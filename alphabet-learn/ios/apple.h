// The few Apple declarations main.m uses, written out so the app can be built without Xcode or its SDK.
// Add to this file whenever main.m starts using something new; a build with Xcode ignores it.
//
// LOOKUP makes the compiler find a class by name when the app runs. It keeps us from having to know which
// framework binary each class lives in, which Apple changes between iOS versions.
#pragma once
#define LOOKUP __attribute__((objc_runtime_visible))
#pragma clang assume_nonnull begin

void *_Nullable dlsym(void *_Nullable library, const char *name);
#define RTLD_DEFAULT ((void *)-2)

struct dispatch_queue_s;
extern struct dispatch_queue_s _dispatch_main_q;
#define dispatch_get_main_queue() (&_dispatch_main_q)
void dispatch_async(struct dispatch_queue_s *queue, void (^block)(void));

typedef _Bool BOOL;
#define YES ((BOOL)1)
#define NO ((BOOL)0)
#define nil ((void *)0)
typedef long NSInteger;
typedef unsigned long NSUInteger;
typedef double CGFloat;
enum { NSUTF8StringEncoding = 4 };
typedef struct _NSRange { NSUInteger location, length; } NSRange;
typedef struct { CGFloat x, y; } CGPoint;
typedef struct { CGFloat width, height; } CGSize;
typedef struct { CGPoint origin; CGSize size; } CGRect;

// ---------------------------------------------------------------- Foundation

@protocol NSObject
@end
__attribute__((objc_root_class))
@interface NSObject <NSObject> {
    Class isa; // must be here: the compiler places our own fields right after it
}
+ (instancetype)alloc;
- (instancetype)init;
@end

@class NSData, NSDictionary;
LOOKUP @interface NSString : NSObject
@property (readonly) NSUInteger length;
- (nullable instancetype)initWithData:(NSData *)data encoding:(NSUInteger)encoding;
+ (instancetype)stringWithFormat:(NSString *)format, ...;
- (BOOL)isEqualToString:(NSString *)other;
- (NSString *)stringByAppendingPathComponent:(NSString *)part;
@end
LOOKUP @interface NSArray : NSObject
@property (readonly) NSUInteger count;
- (id)objectAtIndexedSubscript:(NSUInteger)i;
+ (instancetype)arrayWithObjects:(const id _Nonnull [_Nullable])objects count:(NSUInteger)n;
@end
LOOKUP @interface NSMutableArray : NSArray
- (void)addObject:(id)thing;
@end
LOOKUP @interface NSNumber : NSObject
+ (NSNumber *)numberWithBool:(BOOL)value;
+ (NSNumber *)numberWithFloat:(float)value;
@end
LOOKUP @interface NSError : NSObject
@property (readonly) NSInteger code;
@end
LOOKUP @interface NSLocale : NSObject
+ (instancetype)localeWithLocaleIdentifier:(NSString *)name;
@end
LOOKUP @interface NSAttributedString : NSObject
- (instancetype)initWithString:(NSString *)text;
@end
LOOKUP @interface NSMutableAttributedString : NSAttributedString
- (void)addAttribute:(NSString *)name value:(id)value range:(NSRange)range;
@end
LOOKUP @interface NSTextCheckingResult : NSObject
@property (readonly) NSRange range;
@end
LOOKUP @interface NSRegularExpression : NSObject
+ (nullable instancetype)regularExpressionWithPattern:(NSString *)pattern options:(NSUInteger)options error:(id _Nullable *_Nullable)error;
- (NSArray *)matchesInString:(NSString *)text options:(NSUInteger)options range:(NSRange)range;
@end
LOOKUP @interface NSDictionary : NSObject
+ (instancetype)dictionaryWithObjects:(const id _Nonnull [_Nullable])objects forKeys:(const id _Nonnull [_Nullable])keys count:(NSUInteger)n;
- (nullable id)objectForKeyedSubscript:(nullable id)key;
@end
LOOKUP @interface NSData : NSObject
+ (nullable instancetype)dataWithContentsOfFile:(NSString *)path;
@end
LOOKUP @interface NSJSONSerialization : NSObject
+ (nullable NSData *)dataWithJSONObject:(id)thing options:(NSUInteger)options error:(NSError *_Nullable *_Nullable)error;
@end
LOOKUP @interface NSBundle : NSObject
@property (class, readonly) NSBundle *mainBundle;
@property (readonly) NSString *resourcePath;
@end
LOOKUP @interface NSURL : NSObject
+ (instancetype)URLWithString:(NSString *)s;
@property (readonly) NSString *path;
@property (readonly) NSString *pathExtension;
@end
LOOKUP @interface NSURLRequest : NSObject
+ (instancetype)requestWithURL:(NSURL *)url;
@property (readonly) NSURL *URL;
@end
LOOKUP @interface NSURLResponse : NSObject
@end
LOOKUP @interface NSHTTPURLResponse : NSURLResponse
- (instancetype)initWithURL:(NSURL *)url statusCode:(NSInteger)code HTTPVersion:(NSString *)version headerFields:(NSDictionary *)fields;
@end

// ---------------------------------------------------------------- UIKit

typedef NSInteger UIEventSubtype;
enum { UIEventSubtypeMotionShake = 1 };
typedef NSUInteger UIRectEdge;
enum { UIRectEdgeAll = 15 };
enum { UIImpactFeedbackStyleLight = 0 };
enum { UIScrollViewContentInsetAdjustmentNever = 2 };

LOOKUP @interface UIEvent : NSObject
@end
LOOKUP @interface UIColor : NSObject
+ (UIColor *)colorWithRed:(CGFloat)r green:(CGFloat)g blue:(CGFloat)b alpha:(CGFloat)a;
@end
LOOKUP @interface UIScreen : NSObject
@property (class, readonly) UIScreen *mainScreen;
@property (readonly) CGRect bounds;
@end
LOOKUP @interface UIImpactFeedbackGenerator : NSObject
- (instancetype)initWithStyle:(NSInteger)style;
- (void)impactOccurred;
@end

// Subclassed in main.m, so these are linked for real.
@interface UIResponder : NSObject
- (BOOL)becomeFirstResponder;
@end
LOOKUP @interface UIView : UIResponder
@property (nonatomic, getter=isOpaque) BOOL opaque;
@property (nonatomic, copy, nullable) UIColor *backgroundColor;
@end
LOOKUP @interface UIScrollView : UIView
@property (nonatomic, getter=isScrollEnabled) BOOL scrollEnabled;
@property (nonatomic) NSInteger contentInsetAdjustmentBehavior;
@end
@interface UIViewController : UIResponder
@property (nonatomic, strong) UIView *view;
- (void)viewDidAppear:(BOOL)animated;
@end

LOOKUP @interface UIScene : UIResponder
@end
LOOKUP @interface UIWindowScene : UIScene
@end
LOOKUP @interface UISceneSession : NSObject
@end
LOOKUP @interface UISceneConnectionOptions : NSObject
@end
LOOKUP @interface UIWindow : UIView
- (instancetype)initWithWindowScene:(UIWindowScene *)scene;
@property (nonatomic, strong, nullable) UIViewController *rootViewController;
- (void)makeKeyAndVisible;
@end
LOOKUP @interface UIApplication : UIResponder
@property (nonatomic) BOOL applicationSupportsShakeToEdit;
@end
@protocol UIApplicationDelegate <NSObject>
@end
@protocol UISceneDelegate <NSObject>
@end
@protocol UIWindowSceneDelegate <UISceneDelegate>
@end
int UIApplicationMain(int argc, char *_Nullable argv[_Nonnull], NSString *_Nullable principal, NSString *_Nullable delegate);

// ---------------------------------------------------------------- WebKit

enum { WKAudiovisualMediaTypeNone = 0 };
enum { WKUserScriptInjectionTimeAtDocumentStart = 0 };

@protocol WKURLSchemeTask <NSObject>
@property (nonatomic, readonly, copy) NSURLRequest *request;
- (void)didReceiveResponse:(NSURLResponse *)response;
- (void)didReceiveData:(NSData *)data;
- (void)didFinish;
@end
@protocol WKURLSchemeHandler <NSObject>
@end
@protocol WKScriptMessageHandler <NSObject>
@end
@protocol WKNavigationDelegate <NSObject>
@end
LOOKUP @interface WKScriptMessage : NSObject
@property (nonatomic, readonly, copy) id body;
@end
LOOKUP @interface WKUserScript : NSObject
- (instancetype)initWithSource:(NSString *)source injectionTime:(NSInteger)when forMainFrameOnly:(BOOL)mainOnly;
@end
LOOKUP @interface WKUserContentController : NSObject
- (void)addScriptMessageHandler:(id<WKScriptMessageHandler>)handler name:(NSString *)name;
- (void)addUserScript:(WKUserScript *)script;
@end
LOOKUP @interface WKWebViewConfiguration : NSObject
@property (nonatomic, strong) WKUserContentController *userContentController;
@property (nonatomic) NSUInteger mediaTypesRequiringUserActionForPlayback;
- (void)setURLSchemeHandler:(id<WKURLSchemeHandler>)handler forURLScheme:(NSString *)scheme;
@end
LOOKUP @interface WKWebView : UIView
- (instancetype)initWithFrame:(CGRect)frame configuration:(WKWebViewConfiguration *)configuration;
@property (nonatomic, readonly, strong) UIScrollView *scrollView;
@property (nonatomic, weak, nullable) id<WKNavigationDelegate> navigationDelegate;
@property (nonatomic) BOOL allowsLinkPreview;
- (nullable id)loadRequest:(NSURLRequest *)request;
- (nullable id)reload;
- (void)evaluateJavaScript:(NSString *)script completionHandler:(void (^_Nullable)(id _Nullable, id _Nullable))done;
@end

// ---------------------------------------------------------------- AVFoundation

enum { AVSpeechBoundaryImmediate = 0 };
enum { AVAudioSessionCategoryOptionDefaultToSpeaker = 8 };
LOOKUP @interface AVAudioSession : NSObject
+ (AVAudioSession *)sharedInstance;
- (BOOL)setCategory:(NSString *)category error:(id _Nullable *_Nullable)error;
- (BOOL)setCategory:(NSString *)category withOptions:(NSUInteger)options error:(id _Nullable *_Nullable)error;
- (BOOL)setActive:(BOOL)active error:(id _Nullable *_Nullable)error;
- (void)requestRecordPermission:(void (^)(BOOL))answer;
@end
LOOKUP @interface AVSpeechSynthesisVoice : NSObject
+ (nullable AVSpeechSynthesisVoice *)voiceWithLanguage:(NSString *)code;
@end
LOOKUP @interface AVSpeechUtterance : NSObject
- (instancetype)initWithAttributedString:(NSAttributedString *)text;
@property (nonatomic, strong, nullable) AVSpeechSynthesisVoice *voice;
@property (nonatomic) float rate;
@property (nonatomic) float pitchMultiplier;
@end
@protocol AVSpeechSynthesizerDelegate <NSObject>
@end
LOOKUP @interface AVSpeechSynthesizer : NSObject
@property (nonatomic, weak, nullable) id<AVSpeechSynthesizerDelegate> delegate;
- (void)speakUtterance:(AVSpeechUtterance *)utterance;
- (BOOL)stopSpeakingAtBoundary:(NSInteger)boundary;
@end

LOOKUP @interface AVAudioFormat : NSObject
@property (nonatomic, readonly) double sampleRate;
@property (nonatomic, readonly) unsigned channelCount;
@end
LOOKUP @interface AVAudioTime : NSObject
@end
LOOKUP @interface AVAudioPCMBuffer : NSObject
@property (nonatomic, readonly) unsigned frameLength;
@property (nonatomic, readonly) float *_Nonnull const *_Nullable floatChannelData;
@end
LOOKUP @interface AVAudioInputNode : NSObject
- (AVAudioFormat *)outputFormatForBus:(NSUInteger)bus;
- (void)installTapOnBus:(NSUInteger)bus bufferSize:(unsigned)size format:(nullable AVAudioFormat *)format block:(void (^)(AVAudioPCMBuffer *, AVAudioTime *))block;
- (void)removeTapOnBus:(NSUInteger)bus;
@end
LOOKUP @interface AVAudioEngine : NSObject
@property (nonatomic, readonly) AVAudioInputNode *inputNode;
- (BOOL)startAndReturnError:(id _Nullable *_Nullable)error;
- (void)stop;
@end

// ---------------------------------------------------------------- Speech

typedef NSInteger SFSpeechRecognizerAuthorizationStatus;
enum { SFSpeechRecognizerAuthorizationStatusAuthorized = 3 };
LOOKUP @interface SFTranscription : NSObject
@property (nonatomic, readonly, copy) NSString *formattedString;
@end
LOOKUP @interface SFSpeechRecognitionResult : NSObject
@property (nonatomic, readonly, copy) NSArray *transcriptions;
@property (nonatomic, readonly, getter=isFinal) BOOL final;
@end
LOOKUP @interface SFSpeechRecognitionTask : NSObject
- (void)cancel;
@end
LOOKUP @interface SFSpeechAudioBufferRecognitionRequest : NSObject
@property (nonatomic) BOOL shouldReportPartialResults;
@property (nonatomic) BOOL requiresOnDeviceRecognition;
@property (nonatomic, copy) NSArray *contextualStrings;
- (void)appendAudioPCMBuffer:(AVAudioPCMBuffer *)sound;
- (void)endAudio;
@end
LOOKUP @interface SFSpeechRecognizer : NSObject
+ (SFSpeechRecognizerAuthorizationStatus)authorizationStatus;
+ (void)requestAuthorization:(void (^)(SFSpeechRecognizerAuthorizationStatus))answer;
- (nullable instancetype)initWithLocale:(NSLocale *)locale;
@property (nonatomic, readonly, getter=isAvailable) BOOL available;
@property (nonatomic, readonly) BOOL supportsOnDeviceRecognition;
- (SFSpeechRecognitionTask *)recognitionTaskWithRequest:(SFSpeechAudioBufferRecognitionRequest *)request
                                          resultHandler:(void (^)(SFSpeechRecognitionResult *_Nullable, NSError *_Nullable))handler;
@end

#pragma clang assume_nonnull end
