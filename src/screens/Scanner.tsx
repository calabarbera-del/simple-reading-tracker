import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { cleanIsbn, toIsbn13 } from '../lib/isbn';

/**
 * Camera barcode scanner. Everything happens on the device: the picture
 * is never uploaded. Scanning starts by itself; there is no button to aim.
 */
export default function Scanner({ onIsbn, onTypeInstead }: { onIsbn: (isbn13: string) => void; onTypeInstead: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [notBook, setNotBook] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let controls: IScannerControls | undefined;
    let stopped = false;
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.UPC_A, BarcodeFormat.EAN_8]);
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
    const slowTimer = window.setTimeout(() => setSlow(true), 8000);

    if (!navigator.mediaDevices?.getUserMedia) {
      setProblem('This browser can’t use the camera. Please type the number instead.');
      return () => window.clearTimeout(slowTimer);
    }

    reader
      .decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
        video.current!,
        (result) => {
          if (!result || done.current) return;
          const text = cleanIsbn(result.getText());
          const isbn = toIsbn13(text);
          if (isbn) {
            done.current = true;
            controls?.stop();
            onIsbn(isbn);
          } else {
            setNotBook(true);
          }
        },
      )
      .then((c) => {
        controls = c;
        if (stopped) c.stop();
      })
      .catch((e: Error) => {
        setProblem(
          e?.name === 'NotAllowedError'
            ? 'The camera is turned off for this page. You can allow it in your browser settings, or type the number instead.'
            : 'We couldn’t start the camera. Please type the number instead.',
        );
      });

    return () => {
      stopped = true;
      window.clearTimeout(slowTimer);
      controls?.stop();
    };
  }, [onIsbn]);

  return (
    <div>
      {problem ? (
        <div className="card">
          <p className="error" role="alert">{problem}</p>
          <button className="btn primary wide" onClick={onTypeInstead}>Type the number</button>
        </div>
      ) : (
        <>
          <div className="viewfinder">
            <video ref={video} muted playsInline aria-label="Camera view" />
            <div className="frame" aria-hidden="true" />
          </div>
          <p className="card" style={{ fontSize: '1.1rem', marginTop: 12 }} aria-live="polite">
            {notBook
              ? 'That barcode isn’t a book number. Look for the barcode that starts with 978 or 979.'
              : 'Hold the barcode on the back of the book inside the yellow box.'}
          </p>
          {slow && (
            <div className="card" role="status">
              <p style={{ fontWeight: 700 }}>Having trouble? Type the number under the barcode.</p>
              <button className="btn primary wide" onClick={onTypeInstead}>Type the number</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
