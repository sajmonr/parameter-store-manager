import { useState } from 'react';
import type { PutParameterRequest } from '../../../main/endpoints/parameters/putParameter/putParameter.contract';
import { useCreateParameters } from '../../state/parameters';
import { notifyError } from '../../utils/notify';

// After a create of several parameters that partly failed.
export interface Outcome {
  created: ReadonlySet<string>;
  failed: ReadonlyMap<string, string>;
}

// One parameter to create; it never overwrites.
export type CreateRequest = Omit<PutParameterRequest, 'overwrite'>;

const NO_NAMES: ReadonlySet<string> = new Set();

// Creates a dialog's parameters, never overwriting. When some fail, the
// outcome keeps what was created, so a retry creates only the rest. With
// `notifySingle`, a single one that fails is reported in a notification
// instead.
const useCreateSubmit = ({ notifySingle = true } = {}) => {
  const createParameters = useCreateParameters();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const created = outcome?.created ?? NO_NAMES;

  // `requests` are every parameter the dialog creates; `onCreated` runs once
  // all of them exist.
  const submit = (requests: CreateRequest[], onCreated: () => void) => {
    const pending = requests.filter(request => !created.has(request.name));
    void createParameters
      .mutateAsync(pending.map(request => ({ ...request, overwrite: false })))
      .then(result => {
        const all = [...created, ...result.created];
        if (!result.failed.size) {
          onCreated();
        } else if (notifySingle && requests.length === 1) {
          notifyError('Parameter was not created', undefined, {
            description: [...result.failed.values()][0]
          });
        } else {
          setOutcome({ created: new Set(all), failed: result.failed });
        }
      });
  };

  return {
    submit,
    submitting: createParameters.isPending,
    outcome,
    created,
    // What was created or failed no longer applies to another name.
    clearOutcome: () => setOutcome(null)
  };
};

export default useCreateSubmit;
