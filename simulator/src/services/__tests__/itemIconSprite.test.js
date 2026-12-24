// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ensureActionIconSymbols,
  ensureItemIconSymbols,
  hasActionIconSymbol,
  hasItemIconSymbol,
  itemIconHref,
  itemIconNameFromHrid,
  itemIconSymbolId,
  resolveOfficialItemSpriteUrl,
} from '../itemIconSprite.js';

function createSpriteResponse(symbolId) {
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg"><symbol id="${symbolId}"/></svg>`);
}

function isManifestUrl(url) {
  return String(url).endsWith('/asset-manifest.json');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('itemIconSprite', () => {
  it('uses the current game sprite without consulting the stale manifest', async () => {
    const fetchMock = vi.fn(async () => createSpriteResponse('talisman_belt'));
    vi.stubGlobal('fetch', fetchMock);

    expect(await ensureItemIconSymbols(['/items/talisman_belt'])).toBe(1);

    expect(hasItemIconSymbol('/items/talisman_belt')).toBe(true);
    expect(fetchMock.mock.calls.some(([url]) => isManifestUrl(url))).toBe(false);
  });

  it('falls back to the manifest sprite when the current sprite is gone', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const manifestSpritePath = '/static/media/actions_sprite.manifest.svg';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (isManifestUrl(url)) {
          return Response.json({ files: { 'actions_sprite.manifest.svg': manifestSpritePath } });
        }
        return String(url).endsWith(manifestSpritePath)
          ? createSpriteResponse('constellation_temple')
          : new Response('', { status: 404 });
      }),
    );

    expect(await ensureActionIconSymbols(['/actions/combat/constellation_temple'])).toBe(1);
    expect(hasActionIconSymbol('/actions/combat/constellation_temple')).toBe(true);
  });

  it('maps item hrids to collision-safe SVG symbol references', () => {
    expect(itemIconNameFromHrid('/items/gatherer_cape')).toBe('gatherer_cape');
    expect(itemIconSymbolId('/items/gatherer_cape')).toBe('mwi-item-icon-gatherer_cape');
    expect(itemIconHref('/items/gatherer_cape')).toBe('#mwi-item-icon-gatherer_cape');
    expect(itemIconHref('/items/not safe')).toBe('');
  });

  it('resolves the current sprite path from the official asset manifest', () => {
    expect(
      resolveOfficialItemSpriteUrl({
        files: {
          'static/media/items_sprite.abc123.svg': '/static/media/items_sprite.abc123.svg',
        },
      }),
    ).toBe('https://www.milkywayidle.com/static/media/items_sprite.abc123.svg');
  });

  it('rejects manifests that omit the item sprite', () => {
    expect(() => resolveOfficialItemSpriteUrl({ files: {} })).toThrow(/item sprite/i);
  });
});
