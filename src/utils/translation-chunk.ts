export function splitTranslationText(text: string, maxLength: number): string[] {
    const clean = text.trim();
    if (!clean || maxLength <= 0) return clean ? [clean] : [];
    if (clean.length <= maxLength) return [clean];

    const parts: string[] = [];
    let rest = clean;
    const floorRatio = 0.4;
    while (rest.length > maxLength) {
        const minCut = Math.max(1, Math.floor(maxLength * floorRatio));
        let cut = -1;
        for (let i = maxLength; i >= minCut; i--) {
            const ch = rest[i - 1];
            if ('\n。！？!?；;'.includes(ch)) {
                cut = i;
                break;
            }
        }
        if (cut < 0) {
            for (let i = maxLength; i >= minCut; i--) {
                if (rest[i - 1] === ' ') {
                    cut = i - 1;
                    break;
                }
            }
        }
        if (cut <= 0) cut = maxLength;
        const lastCode = rest.charCodeAt(cut - 1);
        if (lastCode >= 0xd800 && lastCode <= 0xdbff) cut--;
        const piece = rest.slice(0, cut).trim();
        if (piece) parts.push(piece);
        rest = rest.slice(cut).trim();
    }
    if (rest) parts.push(rest);
    return parts;
}
