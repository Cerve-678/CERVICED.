import fs from 'fs';
import path from 'path';

// The bin on a saved form asks "Delete …?" before anything is removed,
// because a deleted form can't be brought back.
const source = fs.readFileSync(
  path.join(__dirname, '../screens/provider/ProviderIntakeFormScreen.tsx'),
  'utf8',
);

function handlerBody(): string {
  const start = source.indexOf('const handleDeleteLibraryForm');
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf('}, [showConfirm, showToast]);', start);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe('deleting a saved form', () => {
  it('asks first and only deletes from the Delete button', () => {
    const body = handlerBody();
    const confirmAt = body.indexOf('showConfirm(');
    const deleteAt = body.indexOf('deleteLibraryForm(form.id)');
    expect(confirmAt).toBeGreaterThan(-1);
    expect(deleteAt).toBeGreaterThan(confirmAt);
    // The delete call sits inside the destructive button's onPress.
    const destructiveAt = body.indexOf("style: 'destructive'");
    expect(destructiveAt).toBeGreaterThan(confirmAt);
    expect(deleteAt).toBeGreaterThan(destructiveAt);
    expect(body).toContain("style: 'cancel'");
  });

  it('names the form in the question', () => {
    expect(handlerBody()).toContain("tr('providerBookings.forms.delete.title', { title: form.title })");
  });
});
