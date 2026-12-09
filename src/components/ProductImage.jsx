import { useState } from 'react';
import { Shirt } from 'lucide-react';

export default function ProductImage({
  src,
  alt,
  accentHex = '#4F46E5',
  className = 'w-full h-44',
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt || 'Clothing product preview'}
        className={`flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 ${className}`}
      >
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full shadow-sm"
          style={{ backgroundColor: accentHex }}
        >
          <Shirt className="h-6 w-6 text-white" aria-hidden="true" />
        </div>
        <span className="mt-2 px-3 text-center text-xs font-medium text-slate-600 dark:text-slate-300 line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover bg-slate-100 dark:bg-slate-800 ${className}`}
    />
  );
}
