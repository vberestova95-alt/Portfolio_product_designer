import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useUi } from '../i18n/LanguageContext.jsx';

/*
 * A picture full size over the page: closed by a click anywhere but on the
 * picture, the cross or Escape. Used by the concepts archive and the UI
 * concepts on the AI home.
 */
export function Lightbox({ src, alt, onClose }) {
  const text = useUi().case;

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  // On the body, so no transformed section around it can hold it in.
  return createPortal(
    <div className="case-lightbox" onClick={onClose}>
      <button className="case-lightbox__close" onClick={onClose} aria-label={text.closeImage}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M18 6L6 18M6 6L18 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <img
        className="case-lightbox__img"
        src={src}
        alt={alt}
        onClick={(event) => event.stopPropagation()}
      />
    </div>,
    document.body,
  );
}
