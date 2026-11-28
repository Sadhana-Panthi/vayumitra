import { useState } from 'react';
import { Wind } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel = 'VayuMitra Visual',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br from-slate-100 via-teal-50/70 to-slate-200 flex flex-col items-center justify-center gap-2 p-6 text-slate-600 ${className}`}
      >
        <Wind className="w-6 h-6 text-teal-700" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600 text-center">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
