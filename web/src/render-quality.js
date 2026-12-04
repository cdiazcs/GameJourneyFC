import {PCFSoftShadowMap, WebGLRenderer} from 'three';

export const RENDER_PROFILES = Object.freeze([
    {id: 'economico', label: 'Económico', shadowSize: 512, maxPixelRatio: 1, antialias: false},
    {id: 'equilibrado', label: 'Equilibrado', shadowSize: 1024, maxPixelRatio: 1.25, antialias: false},
    {id: 'actual', label: 'Actual', shadowSize: 2048, maxPixelRatio: 1.25, antialias: false},
    {id: 'alta', label: 'Alta calidad', shadowSize: 2048, maxPixelRatio: 1.5, antialias: true},
].map(profile => Object.freeze(profile)));

const defaultProfile = RENDER_PROFILES.find(profile => profile.id === 'actual');

export function readRenderProfile(search = '') {
    const id = new URLSearchParams(search).get('quality');
    return RENDER_PROFILES.find(profile => profile.id === id) ?? defaultProfile;
}

export function renderProfileUrl(href, profileId) {
    const url = new URL(href);
    url.searchParams.set('quality', profileId);
    return url.href;
}

export function createTourRenderer(profile, devicePixelRatio = globalThis.devicePixelRatio ?? 1) {
    const renderer = new WebGLRenderer({antialias: profile.antialias});
    renderer.setPixelRatio(Math.min(devicePixelRatio, profile.maxPixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    return renderer;
}

export function configureTourShadow(renderer, shadow, profile) {
    const gl = renderer.getContext();
    const size = Math.min(
        profile.shadowSize,
        renderer.capabilities.maxTextureSize,
        gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
        ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
    );
    shadow.mapSize.set(size, size);
}
