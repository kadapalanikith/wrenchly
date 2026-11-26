import os
import time
import uuid


def uuid7() -> uuid.UUID:
    """Time-ordered UUIDv7 (RFC 9562). Uses stdlib when available (3.14+)."""
    fn = getattr(uuid, "uuid7", None)
    if fn is not None:
        return fn()
    ms = time.time_ns() // 1_000_000
    rand = int.from_bytes(os.urandom(10), "big")
    value = (ms & ((1 << 48) - 1)) << 80
    value |= 0x7 << 76
    value |= ((rand >> 62) & 0xFFF) << 64
    value |= 0x2 << 62
    value |= rand & ((1 << 62) - 1)
    return uuid.UUID(int=value)
