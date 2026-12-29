// Wobblets ABC for iPhone and iPad: a full-screen web view showing the web app bundled in www/, plus
// what a web view cannot do by itself: speak, listen, tick the haptic motor, and notice a shake.
#if __has_include(<UIKit/UIKit.h>)
#import <AVFoundation/AVFoundation.h>
#import <Speech/Speech.h>
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#include <dlfcn.h>
#else
#import "apple.h" // building without Xcode
#endif

/** Never reaches the network: WobbletsShell answers every request from the app's own files. */
static NSString *const HOME = @"wobblets://app/index.html";

/** The same bridge the Android app offers, so the web code does not care where it runs. */
static NSString *const BRIDGE =
    @"(function () {"
     "  var send = function (what, text) { webkit.messageHandlers.wobblets.postMessage([what, text || '']); };"
     "  window.WobbletsNative = {"
     "    speak: function (text) { send('speak', text); },"
     "    hush: function () { send('hush'); },"
     "    canListen: function () { return true; },"
     "    allowListening: function () { send('allow'); },"
     "    listen: function (word) { send('listen', word); },"
     "    finishListening: function () { send('finish'); },"
     "    stopListening: function () { send('stop'); },"
     "    tick: function () { send('tick'); }"
     "  };"
     "})();";

// ---------------------------------------------------------------- the web app's files, voice and touch

/** Gives every lone capital A its sound as a letter, or the voice may read it as the word in "a dog". */
static NSAttributedString *letters(NSString *text) {
    NSMutableAttributedString *marked = [[NSMutableAttributedString alloc] initWithString:text];
    // Looked up by name, because our build has no Apple SDK to link the constant from.
    void **sound = dlsym(RTLD_DEFAULT, "AVSpeechSynthesisIPANotationAttribute");
    if (!sound) return marked;
    NSRegularExpression *lone = [NSRegularExpression regularExpressionWithPattern:@"\\bA\\b" options:0 error:nil];
    NSArray *found = [lone matchesInString:text options:0 range:(NSRange){0, text.length}];
    for (NSUInteger i = 0; i < found.count; i++) {
        NSTextCheckingResult *at = found[i];
        [marked addAttribute:(__bridge NSString *)*sound value:@"ˈe͡ɪ" range:at.range];
    }
    return marked;
}

@interface WobbletsShell : NSObject <WKURLSchemeHandler, WKScriptMessageHandler, WKNavigationDelegate, AVSpeechSynthesizerDelegate>
@property (nonatomic, weak) WKWebView *web;
@end

@implementation WobbletsShell {
    AVSpeechSynthesizer *_voice;
    UIImpactFeedbackGenerator *_haptic;
    AVSpeechUtterance *_line; // the sentence being said
    AVAudioEngine *_ears;
    SFSpeechAudioBufferRecognitionRequest *_request;
    SFSpeechRecognitionTask *_task;
    BOOL _askApple; // this phone could not recognise speech by itself
}

- (instancetype)init {
    if ((self = [super init])) {
        // "Ambient" lets voice and music play together and respects the mute switch, as games do.
        [[AVAudioSession sharedInstance] setCategory:@"AVAudioSessionCategoryAmbient" error:nil];
        _voice = [[AVSpeechSynthesizer alloc] init];
        _voice.delegate = self;
        _haptic = [[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleLight];
    }
    return self;
}

- (void)webView:(WKWebView *)web startURLSchemeTask:(id<WKURLSchemeTask>)task {
    NSURL *url = task.request.URL;
    NSDictionary *types = @{
        @"html": @"text/html; charset=utf-8", @"js": @"text/javascript; charset=utf-8",
        @"css": @"text/css; charset=utf-8", @"svg": @"image/svg+xml",
    };
    NSString *type = types[url.pathExtension];
    NSString *file = [[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"www"] stringByAppendingPathComponent:url.path];
    NSData *body = [NSData dataWithContentsOfFile:file];
    NSHTTPURLResponse *head = [[NSHTTPURLResponse alloc] initWithURL:url
                                                          statusCode:body ? 200 : 404
                                                         HTTPVersion:@"HTTP/1.1"
                                                        headerFields:@{@"Content-Type": type ? type : @"text/plain", @"Cache-Control": @"no-store"}];
    [task didReceiveResponse:head];
    if (body) [task didReceiveData:body];
    [task didFinish];
}

- (void)webView:(WKWebView *)web stopURLSchemeTask:(id<WKURLSchemeTask>)task {
    // Every task is finished as soon as it starts.
}

- (void)userContentController:(WKUserContentController *)c didReceiveScriptMessage:(WKScriptMessage *)message {
    NSArray *call = message.body;
    NSString *what = call[0];
    if ([what isEqualToString:@"tick"]) {
        [_haptic impactOccurred];
        return;
    }
    if ([what isEqualToString:@"allow"]) { [self allowListening]; return; }
    if ([what isEqualToString:@"listen"]) { [self listenFor:call[1]]; return; }
    if ([what isEqualToString:@"finish"]) { [_request endAudio]; return; }
    if ([what isEqualToString:@"stop"]) { [self stopListening]; return; }
    _line = nil;
    [_voice stopSpeakingAtBoundary:AVSpeechBoundaryImmediate];
    if (![what isEqualToString:@"speak"]) return;
    AVSpeechUtterance *line = [[AVSpeechUtterance alloc] initWithAttributedString:letters(call[1])];
    line.voice = [AVSpeechSynthesisVoice voiceWithLanguage:@"en-US"];
    line.rate = 0.42f; // 0.5 is normal talking speed
    line.pitchMultiplier = 1.2f;
    _line = line;
    [_voice speakUtterance:line];
}

- (void)speechSynthesizer:(AVSpeechSynthesizer *)voice didFinishSpeechUtterance:(AVSpeechUtterance *)line {
    if (line == _line) [self tell:@"quiet" value:@YES];
}

/** Tells the web app something. May be called from any thread. */
- (void)tell:(NSString *)kind value:(id)value {
    NSData *json = [NSJSONSerialization dataWithJSONObject:@[kind, value] options:0 error:nil];
    NSString *list = [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding];
    NSString *call = [NSString stringWithFormat:@"window.wobbletsHear && wobbletsHear.apply(null, %@)", list];
    dispatch_async(dispatch_get_main_queue(), ^{
        [self.web evaluateJavaScript:call completionHandler:nil];
    });
}

// ---------------------------------------------------------------- listening, for the speaking game

- (void)allowListening {
    [SFSpeechRecognizer requestAuthorization:^(SFSpeechRecognizerAuthorizationStatus status) {
        if (status != SFSpeechRecognizerAuthorizationStatusAuthorized) { [self tell:@"allowed" value:@NO]; return; }
        [[AVAudioSession sharedInstance] requestRecordPermission:^(BOOL yes) {
            [self tell:@"allowed" value:yes ? @YES : @NO];
        }];
    }];
}

- (void)stopListening {
    if (!_ears) return;
    AVAudioEngine *ears = _ears;
    SFSpeechRecognitionTask *task = _task;
    _ears = nil; _request = nil; _task = nil; // first, so that its last words are ignored
    [ears.inputNode removeTapOnBus:0];
    [ears stop];
    [task cancel];
    [[AVAudioSession sharedInstance] setCategory:@"AVAudioSessionCategoryAmbient" error:nil];
}

- (void)endListening:(NSString *)why {
    [self stopListening];
    [self tell:@"end" value:why];
}

- (void)listenFor:(NSString *)word {
    [self stopListening];
    if ([SFSpeechRecognizer authorizationStatus] != SFSpeechRecognizerAuthorizationStatusAuthorized) { [self tell:@"end" value:@"blocked"]; return; }
    SFSpeechRecognizer *recognizer = [[SFSpeechRecognizer alloc] initWithLocale:[NSLocale localeWithLocaleIdentifier:@"en-US"]];
    AVAudioSession *audio = [AVAudioSession sharedInstance];
    if (!recognizer.isAvailable || ![audio setCategory:@"AVAudioSessionCategoryPlayAndRecord" withOptions:AVAudioSessionCategoryOptionDefaultToSpeaker error:nil]
        || ![audio setActive:YES error:nil]) {
        [audio setCategory:@"AVAudioSessionCategoryAmbient" error:nil];
        [self tell:@"end" value:@"broken"];
        return;
    }
    _ears = [[AVAudioEngine alloc] init];
    AVAudioInputNode *mic = _ears.inputNode;
    AVAudioFormat *format = [mic outputFormatForBus:0];
    if (format.sampleRate <= 0 || format.channelCount == 0) { [self endListening:@"broken"]; return; } // no microphone, or it is not allowed

    SFSpeechAudioBufferRecognitionRequest *request = [[SFSpeechAudioBufferRecognitionRequest alloc] init];
    BOOL alone = recognizer.supportsOnDeviceRecognition && !_askApple;
    request.shouldReportPartialResults = YES;
    request.requiresOnDeviceRecognition = alone;
    request.contextualStrings = @[word];
    _request = request;
    __block BOOL spoke = NO;
    [mic installTapOnBus:0 bufferSize:2048 format:format block:^(AVAudioPCMBuffer *sound, AVAudioTime *when) {
        [request appendAudioPCMBuffer:sound];
        if (!sound.floatChannelData) return;
        float sum = 0;
        unsigned count = sound.frameLength;
        for (unsigned i = 0; i < count; i++) sum += sound.floatChannelData[0][i] * sound.floatChannelData[0][i];
        float power = count ? sum / count : 0; // about 0.0001 for a quiet room, 0.01 for a clear voice
        [self tell:@"loud" value:@(power > 0.01f ? 1.0f : power * 100)];
        if (power > 0.002f && !spoke) { spoke = YES; [self tell:@"spoke" value:@YES]; }
    }];
    if (![_ears startAndReturnError:nil]) { [self endListening:@"broken"]; return; }
    [self tell:@"ready" value:@YES];

    _task = [recognizer recognitionTaskWithRequest:request resultHandler:^(SFSpeechRecognitionResult *result, NSError *error) {
        dispatch_async(dispatch_get_main_queue(), ^{
            if (request != self->_request) return;
            if (result) {
                NSMutableArray *guesses = [[NSMutableArray alloc] init];
                for (NSUInteger i = 0; i < result.transcriptions.count; i++) {
                    SFTranscription *guess = result.transcriptions[i];
                    [guesses addObject:guess.formattedString];
                }
                [self tell:result.isFinal ? @"text" : @"maybe" value:guesses];
                if (result.isFinal) [self endListening:@"done"];
            } else if (error) {
                BOOL silence = error.code == 1110 || error.code == 203; // "no speech detected"
                if (!silence && alone) { self->_askApple = YES; [self listenFor:word]; return; }
                [self endListening:silence ? @"silence" : @"broken"];
            }
        });
    }];
}

/** iOS may drop the page to free memory; start again rather than stay blank. */
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    [web reload];
}

@end

// ---------------------------------------------------------------- the screen

@interface WobbletsScreen : UIViewController
@end

@implementation WobbletsScreen {
    WobbletsShell *_shell;
}

- (void)loadView {
    _shell = [[WobbletsShell alloc] init];
    WKWebViewConfiguration *setup = [[WKWebViewConfiguration alloc] init];
    [setup setURLSchemeHandler:_shell forURLScheme:@"wobblets"];
    setup.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
    [setup.userContentController addScriptMessageHandler:_shell name:@"wobblets"];
    [setup.userContentController addUserScript:[[WKUserScript alloc] initWithSource:BRIDGE
                                                                      injectionTime:WKUserScriptInjectionTimeAtDocumentStart
                                                                   forMainFrameOnly:YES]];

    WKWebView *web = [[WKWebView alloc] initWithFrame:UIScreen.mainScreen.bounds configuration:setup];
    web.navigationDelegate = _shell;
    _shell.web = web;
    web.allowsLinkPreview = NO;
    web.opaque = NO; // no white flash while the page loads
    web.backgroundColor = [UIColor colorWithRed:0x7A / 255.0 green:0xD3 / 255.0 blue:1 alpha:1];
    web.scrollView.scrollEnabled = NO;
    web.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    self.view = web;
    [web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:HOME]]];
}

- (BOOL)prefersStatusBarHidden {
    return YES;
}

/** Small hands swipe everywhere: leaving the app or opening the control centre takes a second swipe. */
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures {
    return UIRectEdgeAll;
}

- (void)motionBegan:(UIEventSubtype)motion withEvent:(UIEvent *)event {
    if (motion != UIEventSubtypeMotionShake) return;
    [(WKWebView *)self.view evaluateJavaScript:@"window.dispatchEvent(new Event('wobblets-shake'))" completionHandler:nil];
}

- (BOOL)canBecomeFirstResponder {
    return YES; // shakes go to the first responder
}

- (void)viewDidAppear:(BOOL)animated {
    [super viewDidAppear:animated];
    [self becomeFirstResponder];
}

@end

// ---------------------------------------------------------------- start-up

@interface SceneDelegate : UIResponder <UIWindowSceneDelegate>
@property (nonatomic, strong) UIWindow *window;
@end

@implementation SceneDelegate

- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    self.window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window.rootViewController = [[WobbletsScreen alloc] init];
    [self.window makeKeyAndVisible];
}

@end

@interface AppDelegate : UIResponder <UIApplicationDelegate>
@end

@implementation AppDelegate

- (BOOL)application:(UIApplication *)app didFinishLaunchingWithOptions:(NSDictionary *)options {
    app.applicationSupportsShakeToEdit = NO; // no "Undo typing" box when the tree is shaken
    return YES;
}

@end

int main(int argc, char *argv[]) {
    @autoreleasepool {
        return UIApplicationMain(argc, argv, nil, @"AppDelegate");
    }
}
