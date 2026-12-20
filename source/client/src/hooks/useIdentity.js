import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';

function getOrCreateUserId() {
  let id = localStorage.getItem('anon_user_id');
  if (!id) {
    id = uuidv4();
    localStorage.setItem('anon_user_id', id);
  }
  return id;
}

export function useIdentity() {
  const userId = getOrCreateUserId();
  const [displayName, setDisplayName] = useState(
    () => localStorage.getItem('anon_display_name') || ''
  );

  function saveName(name) {
    localStorage.setItem('anon_display_name', name);
    setDisplayName(name);
  }

  return { userId, displayName, saveName };
}
