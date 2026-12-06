import { useState } from 'react';
import ValueWell from './ValueWell';

// A value that was not saved, for the user to copy somewhere safe. It is
// masked until revealed wherever it is shown.
const UnsavedValue = ({ value }: { value: string }) => {
  const [revealed, setRevealed] = useState(false);
  return (
    <ValueWell
      value={value}
      secure
      revealed={revealed}
      onToggleReveal={() => setRevealed(shown => !shown)}
    />
  );
};

export default UnsavedValue;
