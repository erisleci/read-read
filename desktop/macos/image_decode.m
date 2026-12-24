#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>
#include <math.h>
#include <stdint.h>
#include <string.h>

#if !__has_feature(objc_arc)
#error "desktop/macos/image_decode.m must be compiled with -fobjc-arc"
#endif

static const uint64_t MAX_DECODE_INPUT_BYTES = 16u * 1024u * 1024u;
static const uint32_t MAX_DECODE_DIM_HARD = 4096u;
static const uint32_t DEFAULT_MAX_DIM = 2048u;

uint64_t read_read_macos_decode_image(
    const uint8_t *data,
    uint64_t data_len,
    uint32_t max_dim,
    uint32_t *dims_out,
    uint64_t dims_cap,
    uint8_t *rgba_out,
    uint64_t rgba_cap
);

static void compute_scaled_dims(double src_w, double src_h, double scale, uint32_t max_dim, uint32_t *out_w, uint32_t *out_h) {
    double w = src_w * scale;
    double h = src_h * scale;
    double limit = (double)max_dim;
    if (w > limit || h > limit) {
        double shrink = (w >= h) ? (limit / w) : (limit / h);
        w *= shrink;
        h *= shrink;
    }
    uint32_t iw = (uint32_t)llround(w);
    uint32_t ih = (uint32_t)llround(h);
    if (iw < 1u) iw = 1u;
    if (ih < 1u) ih = 1u;
    if (iw > max_dim) iw = max_dim;
    if (ih > max_dim) ih = max_dim;
    *out_w = iw;
    *out_h = ih;
}

static void unpremultiply_rgba8(uint8_t *rgba, uint64_t pixel_count) {
    for (uint64_t i = 0; i < pixel_count; i++) {
        uint8_t *p = rgba + i * 4u;
        uint32_t a = p[3];
        if (a > 0u && a < 255u) {
            uint32_t r = ((uint32_t)p[0] * 255u + (a >> 1)) / a;
            uint32_t g = ((uint32_t)p[1] * 255u + (a >> 1)) / a;
            uint32_t b = ((uint32_t)p[2] * 255u + (a >> 1)) / a;
            p[0] = (uint8_t)(r > 255u ? 255u : r);
            p[1] = (uint8_t)(g > 255u ? 255u : g);
            p[2] = (uint8_t)(b > 255u ? 255u : b);
        }
    }
}

static void write_dims(uint32_t *dims_out, uint64_t dims_cap, uint32_t tex_w, uint32_t tex_h, uint32_t nat_w, uint32_t nat_h) {
    if (!dims_out) return;
    if (dims_cap >= 1u) dims_out[0] = tex_w;
    if (dims_cap >= 2u) dims_out[1] = tex_h;
    if (dims_cap >= 3u) dims_out[2] = nat_w;
    if (dims_cap >= 4u) dims_out[3] = nat_h;
}

static CGContextRef create_srgb_rgba_context(uint8_t *rgba_out, uint32_t w, uint32_t h) {
    memset(rgba_out, 0, (size_t)w * (size_t)h * 4u);
    CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    if (!cs) cs = CGColorSpaceCreateDeviceRGB();
    if (!cs) return NULL;
    CGContextRef ctx = CGBitmapContextCreate(
        rgba_out,
        (size_t)w,
        (size_t)h,
        8u,
        (size_t)w * 4u,
        cs,
        (CGBitmapInfo)(kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big)
    );
    CGColorSpaceRelease(cs);
    if (ctx) {
        CGContextSetInterpolationQuality(ctx, kCGInterpolationHigh);
    }
    return ctx;
}

static uint64_t decode_via_imageio(
    NSData *nsData,
    uint32_t max_dim,
    uint32_t *dims_out,
    uint64_t dims_cap,
    uint8_t *rgba_out,
    uint64_t rgba_cap
) {
    CGImageSourceRef src = CGImageSourceCreateWithData((__bridge CFDataRef)nsData, NULL);
    if (!src) return 0u;
    if (CGImageSourceGetCount(src) == 0) {
        CFRelease(src);
        return 0u;
    }

    uint32_t nat_w = 0u;
    uint32_t nat_h = 0u;
    CFDictionaryRef props = CGImageSourceCopyPropertiesAtIndex(src, 0, NULL);
    if (props) {
        NSNumber *pw = (__bridge NSNumber *)CFDictionaryGetValue(props, kCGImagePropertyPixelWidth);
        NSNumber *ph = (__bridge NSNumber *)CFDictionaryGetValue(props, kCGImagePropertyPixelHeight);
        NSNumber *orient = (__bridge NSNumber *)CFDictionaryGetValue(props, kCGImagePropertyOrientation);
        if (pw && ph) {
            double w = pw.doubleValue;
            double h = ph.doubleValue;
            int o = orient ? orient.intValue : 1;
            if (o >= 5 && o <= 8) {
                double tmp = w;
                w = h;
                h = tmp;
            }
            if (w >= 1.0 && h >= 1.0) {
                nat_w = (uint32_t)llround(w);
                nat_h = (uint32_t)llround(h);
            }
        }
        CFRelease(props);
    }

    CGImageRef cgImg = NULL;
    if (nat_w == 0u || nat_h == 0u) {
        cgImg = CGImageSourceCreateImageAtIndex(src, 0, NULL);
        if (!cgImg) {
            CFRelease(src);
            return 0u;
        }
        nat_w = (uint32_t)CGImageGetWidth(cgImg);
        nat_h = (uint32_t)CGImageGetHeight(cgImg);
        if (nat_w == 0u || nat_h == 0u) {
            CGImageRelease(cgImg);
            CFRelease(src);
            return 0u;
        }
    }

    uint32_t tex_w = 0u;
    uint32_t tex_h = 0u;
    compute_scaled_dims((double)nat_w, (double)nat_h, 1.0, max_dim, &tex_w, &tex_h);
    uint64_t needed = (uint64_t)tex_w * (uint64_t)tex_h * 4u;
    write_dims(dims_out, dims_cap, tex_w, tex_h, nat_w, nat_h);

    if (!rgba_out || rgba_cap < needed) {
        if (cgImg) CGImageRelease(cgImg);
        CFRelease(src);
        return needed;
    }

    if (!cgImg) {
        uint32_t max_side = tex_w >= tex_h ? tex_w : tex_h;
        NSDictionary *thumbOpts = @{
            (__bridge NSString *)kCGImageSourceCreateThumbnailFromImageAlways : @YES,
            (__bridge NSString *)kCGImageSourceCreateThumbnailWithTransform : @YES,
            (__bridge NSString *)kCGImageSourceThumbnailMaxPixelSize : @(max_side),
        };
        cgImg = CGImageSourceCreateThumbnailAtIndex(src, 0, (__bridge CFDictionaryRef)thumbOpts);
        if (!cgImg) {
            cgImg = CGImageSourceCreateImageAtIndex(src, 0, NULL);
        }
    }
    CFRelease(src);
    if (!cgImg) return 0u;

    CGContextRef ctx = create_srgb_rgba_context(rgba_out, tex_w, tex_h);
    if (!ctx) {
        CGImageRelease(cgImg);
        return 0u;
    }
    CGContextDrawImage(ctx, CGRectMake(0.0, 0.0, (CGFloat)tex_w, (CGFloat)tex_h), cgImg);
    CGContextRelease(ctx);
    CGImageRelease(cgImg);
    unpremultiply_rgba8(rgba_out, (uint64_t)tex_w * (uint64_t)tex_h);
    return needed;
}

static uint64_t decode_via_nsimage(
    NSData *nsData,
    uint32_t max_dim,
    uint32_t *dims_out,
    uint64_t dims_cap,
    uint8_t *rgba_out,
    uint64_t rgba_cap
) {
    NSImage *img = [[NSImage alloc] initWithData:nsData];
    if (!img) return 0u;

    NSSize sz = img.size;
    if ((sz.width < 1.0 || sz.height < 1.0) && img.representations.count > 0) {
        NSImageRep *rep = img.representations.firstObject;
        if (rep.size.width >= 1.0 && rep.size.height >= 1.0) {
            sz = rep.size;
        } else if (rep.pixelsWide > 0 && rep.pixelsHigh > 0) {
            sz = NSMakeSize((CGFloat)rep.pixelsWide, (CGFloat)rep.pixelsHigh);
        }
    }
    if (sz.width < 1.0 || sz.height < 1.0 || !isfinite(sz.width) || !isfinite(sz.height)) {
        return 0u;
    }

    uint32_t nat_w = (uint32_t)llround(sz.width);
    uint32_t nat_h = (uint32_t)llround(sz.height);
    if (nat_w < 1u) nat_w = 1u;
    if (nat_h < 1u) nat_h = 1u;

    // Rasterize vector representations (such as SVG via _NSSVGImageRep) at 2x for crisp Retina detail.
    uint32_t tex_w = 0u;
    uint32_t tex_h = 0u;
    compute_scaled_dims(sz.width, sz.height, 2.0, max_dim, &tex_w, &tex_h);
    uint64_t needed = (uint64_t)tex_w * (uint64_t)tex_h * 4u;
    write_dims(dims_out, dims_cap, tex_w, tex_h, nat_w, nat_h);

    if (!rgba_out || rgba_cap < needed) {
        return needed;
    }

    CGContextRef ctx = create_srgb_rgba_context(rgba_out, tex_w, tex_h);
    if (!ctx) return 0u;

    NSGraphicsContext *prev = [NSGraphicsContext currentContext];
    NSGraphicsContext *gc = [NSGraphicsContext graphicsContextWithCGContext:ctx flipped:NO];
    if (!gc) {
        CGContextRelease(ctx);
        return 0u;
    }
    [NSGraphicsContext setCurrentContext:gc];
    [img drawInRect:NSMakeRect(0.0, 0.0, (CGFloat)tex_w, (CGFloat)tex_h)
           fromRect:NSZeroRect
          operation:NSCompositingOperationSourceOver
           fraction:1.0];
    [gc flushGraphics];
    [NSGraphicsContext setCurrentContext:prev];
    CGContextRelease(ctx);

    unpremultiply_rgba8(rgba_out, (uint64_t)tex_w * (uint64_t)tex_h);
    return needed;
}

uint64_t read_read_macos_decode_image(
    const uint8_t *data,
    uint64_t data_len,
    uint32_t max_dim,
    uint32_t *dims_out,
    uint64_t dims_cap,
    uint8_t *rgba_out,
    uint64_t rgba_cap
) {
    if (!data || data_len == 0u || data_len > MAX_DECODE_INPUT_BYTES) return 0u;
    if (max_dim == 0u) max_dim = DEFAULT_MAX_DIM;
    if (max_dim > MAX_DECODE_DIM_HARD) max_dim = MAX_DECODE_DIM_HARD;

    @autoreleasepool {
        NSData *nsData = [NSData dataWithBytesNoCopy:(void *)data length:(NSUInteger)data_len freeWhenDone:NO];
        if (!nsData) return 0u;

        uint64_t got = decode_via_imageio(nsData, max_dim, dims_out, dims_cap, rgba_out, rgba_cap);
        if (got > 0u) return got;
        return decode_via_nsimage(nsData, max_dim, dims_out, dims_cap, rgba_out, rgba_cap);
    }
}
