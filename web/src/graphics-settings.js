// Parámetros de diagnóstico del material académico, leídos al cargar la página.
export const DEFAULT_AMBIENT = 0.45;

export function readGraphicsSettings(search = '') {
    const params = new URLSearchParams(search);
    const raw = params.get('ambient');
    const number = raw === null || raw.trim() === '' ? NaN : Number(raw);
    const ambient = Number.isFinite(number)
        ? Math.min(1, Math.max(0, number))
        : DEFAULT_AMBIENT;

    return {
        ambient,
        shadowsEnabled: params.get('shadows') !== '0'
    };
}
