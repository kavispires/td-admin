import { useSelector } from '@tanstack/react-store';
import { Store } from '@tanstack/store';

type GlobalSaveState = {
  pendingSave: boolean;
  dirtyOwners: Dictionary<true>;
};

export const globalSaveStore = new Store<GlobalSaveState>({
  pendingSave: false,
  dirtyOwners: {},
});

function preventUnsavedUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = '';
}

export function setSaveOwnerPending(owner: string, isDirty: boolean) {
  const previous = globalSaveStore.state;
  if (Boolean(previous.dirtyOwners[owner]) === isDirty) return;
  const dirtyOwners = { ...previous.dirtyOwners };
  if (isDirty) dirtyOwners[owner] = true;
  else delete dirtyOwners[owner];
  const pendingSave = Object.keys(dirtyOwners).length > 0;
  globalSaveStore.setState(() => ({ dirtyOwners, pendingSave }));
  if (typeof window !== 'undefined' && previous.pendingSave !== pendingSave) {
    if (pendingSave) window.addEventListener('beforeunload', preventUnsavedUnload);
    else window.removeEventListener('beforeunload', preventUnsavedUnload);
  }
}

export const useGlobalSaveState = () => useSelector(globalSaveStore, (state) => state);
