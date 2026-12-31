// Branding's Preview and Get ideas pass the room under the page as children.
// It sat after Reviews, so when a look or the provider's own order moved
// Reviews up, the room was a gap mid-page (owner, 2026-12-31: "a lot of gap
// between services and reviews in some layout arrangements").
import * as fs from 'fs';
import * as path from 'path';

const source = fs.readFileSync(path.join(__dirname, '../features/providers/ProfileStylePreview.tsx'), 'utf8');

describe("the Preview's room under the page", () => {
  it('is drawn once, after every section and the foot', () => {
    expect(source.match(/\{children\}/g)).toHaveLength(1);
    const room = source.indexOf('{children}');
    expect(room).toBeGreaterThan(source.indexOf('<ProviderPageFoot'));
    expect(room).toBeGreaterThan(source.indexOf('<LatteBookBar'));
    expect(room).toBeLessThan(source.indexOf('</ScrollView>', room));
  });
});
