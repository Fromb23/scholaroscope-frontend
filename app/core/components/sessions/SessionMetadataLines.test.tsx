import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it } from 'vitest';
import { SessionMetadataLines } from './SessionMetadataLines';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
it('renders each header field once in two compact wrapping paragraphs', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(<SessionMetadataLines context={['Class A', 'Computing', 'Fri, Dec 11, 2026']} details={['10:16 - 11:10 PM', 'Online', 'Semester 1', 'Lesson']} />); });
  expect(view.root.findAllByType('p').map(p => p.children.join(''))).toEqual(['Class A · Computing · Fri, Dec 11, 2026', '10:16 - 11:10 PM · Online · Semester 1 · Lesson']);
  expect(view.root.findAllByType('details')).toHaveLength(0);
  await act(async () => view.unmount());
});
it('omits blank metadata and separators and hides an empty secondary line', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(<SessionMetadataLines context={[null, 'Computing', '']} details={['', undefined, '   ']} />); });
  expect(view.root.findAllByType('p').map(p => p.children.join(''))).toEqual(['Computing']);
  await act(async () => view.unmount());
});
