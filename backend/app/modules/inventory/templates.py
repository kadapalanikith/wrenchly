# Starter parts list for two-wheeler garages (onboarding step 3).
# Prices are 0 on purpose: the PRD says the owner edits prices; we never guess them.
# (name, unit, sale_price_paise, aliases)
TWO_WHEELER_BASIC: list[tuple[str, str, int, list[str]]] = [
    ("Engine oil", "litre", 0, ["oil", "engine oil", "motor oil"]),
    ("Oil filter", "pc", 0, ["oil filter"]),
    ("Air filter", "pc", 0, ["air filter"]),
    ("Spark plug", "pc", 0, ["plug", "spark plug"]),
    ("Brake shoe", "set", 0, ["brake shoe", "brake shoes", "brake pad", "brake pads"]),
    ("Disc brake pad", "set", 0, ["disc pad", "disc brake pad"]),
    ("Brake cable", "pc", 0, ["brake cable", "brake wire"]),
    ("Clutch cable", "pc", 0, ["clutch cable", "clutch wire"]),
    ("Accelerator cable", "pc", 0, ["accelerator cable", "throttle cable"]),
    ("Clutch plate", "set", 0, ["clutch plate", "clutch plates"]),
    ("Chain sprocket kit", "set", 0, ["chain set", "chain sprocket", "chain kit"]),
    ("Chain lubricant", "pc", 0, ["chain lube", "chain spray"]),
    ("Battery", "pc", 0, ["battery"]),
    ("Headlight bulb", "pc", 0, ["headlight bulb", "head light bulb"]),
    ("Indicator bulb", "pc", 0, ["indicator bulb"]),
    ("Tyre tube", "pc", 0, ["tube"]),
    ("Puncture patch", "pc", 0, ["puncture", "patch"]),
    ("Coolant", "litre", 0, ["coolant"]),
    ("Brake fluid", "pc", 0, ["brake oil", "brake fluid"]),
    ("Fork oil", "litre", 0, ["fork oil"]),
]
