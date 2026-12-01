import { renderHook } from '@testing-library/react';
import { useK8sModel } from '@console/dynamic-plugin-sdk/src/lib-core';
import type { K8sModel, K8sResourceKind } from '@console/internal/module/k8s';
import { useNamespaceActionsProvider, useProjectActionsProvider } from '../project-provider';

jest.mock('@console/dynamic-plugin-sdk/src/lib-core', () => ({ useK8sModel: jest.fn() }));
jest.mock('@console/dynamic-plugin-sdk', () => ({}));
jest.mock('@console/internal/components/modals/delete-namespace-modal', () => ({
  useDeleteNamespaceModalLauncher: () => jest.fn(),
}));
jest.mock('@console/internal/module/k8s', () => ({ referenceFor: jest.fn() }));
jest.mock('../../hooks/useCommonActions', () => ({ useCommonActions: () => [{}, true] }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const providers = [
  ['namespace', useNamespaceActionsProvider, undefined, 'namespaces', 'Namespace'],
  ['project', useProjectActionsProvider, 'project.openshift.io', 'projects', 'Project'],
] as const;

describe.each(providers)('%s actions', (_description, useProvider, apiGroup, plural, kind) => {
  beforeEach(() => {
    (useK8sModel as jest.Mock).mockReturnValue([
      { apiGroup, plural, kind, labelKey: kind } as K8sModel,
      false,
    ]);
  });

  it('reviews delete permission in the target namespace', () => {
    const resource: K8sResourceKind = {
      apiVersion: 'v1',
      kind,
      metadata: { name: 'test-project' },
    };
    const { result } = renderHook(() => useProvider(resource));

    expect(result.current[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'delete-project',
          accessReview: expect.objectContaining({
            group: apiGroup,
            resource: plural,
            name: 'test-project',
            namespace: 'test-project',
            verb: 'delete',
          }),
        }),
      ]),
    );
  });

  it.each([
    ['default', { name: 'default' }, undefined],
    ['terminating', { name: 'test-project' }, { phase: 'Terminating' }],
  ])('does not offer deletion for a %s resource', (_state, metadata, status) => {
    const resource: K8sResourceKind = { apiVersion: 'v1', kind, metadata, status };
    const { result } = renderHook(() => useProvider(resource));

    expect(result.current[0]).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 'delete-project' })]),
    );
  });
});
