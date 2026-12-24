#import <AppKit/AppKit.h>
#include <stdint.h>

#if !__has_feature(objc_arc)
#error "desktop/macos/window_actions.m must be compiled with -fobjc-arc"
#endif

void read_read_macos_titlebar_double_click(void);

void read_read_macos_titlebar_double_click(void) {
    @autoreleasepool {
        NSWindow *win = [NSApp keyWindow];
        if (!win) win = [NSApp mainWindow];
        if (!win) {
            for (NSWindow *candidate in [NSApp windows]) {
                if (candidate.isVisible && (candidate.styleMask & NSWindowStyleMaskTitled) != 0) {
                    win = candidate;
                    break;
                }
            }
        }
        if (!win) return;
        NSString *action = [[NSUserDefaults standardUserDefaults] stringForKey:@"AppleActionOnDoubleClick"];
        if (action && [action caseInsensitiveCompare:@"Minimize"] == NSOrderedSame) {
            [win performMiniaturize:nil];
        } else if (action && [action caseInsensitiveCompare:@"None"] == NSOrderedSame) {
            // User explicitly disabled titlebar double-click action in System Settings.
        } else {
            [win performZoom:nil];
        }
    }
}
