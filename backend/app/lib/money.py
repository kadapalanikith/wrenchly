def rupees(paise: int) -> str:
    """Indian grouping: 12345600 -> '₹1,23,456'; shows paise only when non-zero."""
    neg = paise < 0
    paise = abs(int(paise))
    r, p = divmod(paise, 100)
    s = str(r)
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        s = ",".join(groups) + "," + tail
    out = f"₹{s}" + (f".{p:02d}" if p else "")
    return "-" + out if neg else out
