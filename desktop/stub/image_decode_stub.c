#include <stdint.h>

uint64_t read_read_macos_decode_image(
    const uint8_t *data,
    uint64_t data_len,
    uint32_t max_dim,
    uint32_t *dims_out,
    uint64_t dims_cap,
    uint8_t *rgba_out,
    uint64_t rgba_cap
);

uint64_t read_read_macos_decode_image(
    const uint8_t *data,
    uint64_t data_len,
    uint32_t max_dim,
    uint32_t *dims_out,
    uint64_t dims_cap,
    uint8_t *rgba_out,
    uint64_t rgba_cap
) {
    (void)data;
    (void)data_len;
    (void)max_dim;
    (void)dims_out;
    (void)dims_cap;
    (void)rgba_out;
    (void)rgba_cap;
    return 0u;
}
