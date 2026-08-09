import { useEffect, useState } from 'react';

import { resolveProfileImageDisplayUri } from './media-display';
import { sanitizePersistedProfileImageUri } from './media-uri';

export function useProfileImageDisplayUri(persistedUri: string | null | undefined) {
  const [displayUri, setDisplayUri] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const sanitizedUri = sanitizePersistedProfileImageUri(persistedUri);

    if (!sanitizedUri) {
      setDisplayUri(null);
      return () => {
        active = false;
      };
    }

    void resolveProfileImageDisplayUri(sanitizedUri).then((nextDisplayUri) => {
      if (active) {
        setDisplayUri(nextDisplayUri);
      }
    });

    return () => {
      active = false;
    };
  }, [persistedUri]);

  return displayUri;
}
