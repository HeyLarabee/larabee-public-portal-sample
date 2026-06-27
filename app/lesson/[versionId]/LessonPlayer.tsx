'use client';

// Hosts the embed iframe and reacts to the messages the player posts to this
// window when the learner completes or exits the lesson.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Props {
  versionId: string;
  embedSrc: string;
  larabeeOrigin: string;
}

export default function LessonPlayer({ versionId, embedSrc, larabeeOrigin }: Props) {
  const router = useRouter();
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      // Only handle messages from the embed origin.
      if (event.origin !== larabeeOrigin) return;
      const type = (event.data as { type?: string } | null)?.type;

      if (type === 'larabee:lesson_complete') {
        setCompleted(true);

        // Your hook: add side effects here — issue a certificate, POST to your
        // CRM/webhook, fire analytics, unlock the next lesson. `versionId`
        // identifies the lesson.
        //   e.g. fetch('/api/your-completion-hook', {
        //          method: 'POST',
        //          body: JSON.stringify({ versionId }),
        //        });
      } else if (type === 'larabee:lesson_close' || type === 'larabee:exit') {
        router.push('/');
      }
    }

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [larabeeOrigin, router, versionId]);

  return (
    <div>
      <Link href="/" className="lesson-back">← Back to catalog</Link>
      {completed && (
        <div className="lesson-done" role="status" aria-live="polite">
          ✓ Lesson complete — your progress is saved. <Link href="/">Back to catalog</Link>
        </div>
      )}
      <iframe
        className="lesson-frame"
        src={embedSrc}
        title="Lesson"
        allow="fullscreen; autoplay; encrypted-media"
        allowFullScreen
      />
    </div>
  );
}
