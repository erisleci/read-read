#import <AppKit/AppKit.h>
#include <fcntl.h>
#include <stdint.h>
#include <unistd.h>

#if !__has_feature(objc_arc)
#error "desktop/macos/settings_menu.m must be compiled with -fobjc-arc"
#endif

int32_t read_read_macos_settings_menu(void);
uint32_t read_read_macos_take_settings_request(void);

// The menu writes a byte here, and the window loop watches the other end.
static int g_pipe[2] = {-1, -1};

@interface ReadReadMenuTarget : NSObject
- (void)openSettings:(id)sender;
@end

@implementation ReadReadMenuTarget
- (void)openSettings:(id)sender {
    (void)sender;
    for (NSWindow *win in [NSApp windows]) {
        if (win.isMiniaturized) [win deminiaturize:nil];
    }
    const uint8_t one = 1;
    // A full pipe already holds a request, so a failed write loses nothing.
    (void)!write(g_pipe[1], &one, 1);
}
@end

static ReadReadMenuTarget *g_target = nil;

// Adds "Settings…" with Command-comma to the app menu. Returns the descriptor that becomes readable
// when it is chosen, or -1 when there is no menu.
int32_t read_read_macos_settings_menu(void) {
    @autoreleasepool {
        if (g_target) return g_pipe[0];
        NSMenu *menu = [[NSApp mainMenu] itemAtIndex:0].submenu;
        if (!menu || pipe(g_pipe) != 0) return -1;
        for (int i = 0; i < 2; i++) {
            fcntl(g_pipe[i], F_SETFL, O_NONBLOCK);
            fcntl(g_pipe[i], F_SETFD, FD_CLOEXEC);
        }
        g_target = [[ReadReadMenuTarget alloc] init];
        NSMenuItem *item = [[NSMenuItem alloc] initWithTitle:@"Settings\u2026" action:@selector(openSettings:) keyEquivalent:@","];
        item.target = g_target;
        // The toolkit names these after the first window, which carries the title of a book.
        for (NSMenuItem *known in menu.itemArray) {
            if (known.action == @selector(hide:)) known.title = @"Hide read-read";
            if ([known.keyEquivalent isEqualToString:@"q"]) known.title = @"Quit read-read";
        }
        [menu insertItem:item atIndex:0];
        [menu insertItem:[NSMenuItem separatorItem] atIndex:1];
        return g_pipe[0];
    }
}

// Whether "Settings…" was chosen since the last call.
uint32_t read_read_macos_take_settings_request(void) {
    if (g_pipe[0] < 0) return 0;
    uint8_t buf[16];
    uint32_t any = 0;
    while (read(g_pipe[0], buf, sizeof buf) > 0) any = 1;
    return any;
}
