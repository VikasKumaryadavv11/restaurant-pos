import { useState } from 'react';
import { assetUrl } from '../../services/api';

interface Props {
  src?: string | null;
  name: string;
  isVeg?: boolean;
  className?: string;
}

export default function MenuItemImage({ src, name, isVeg = true, className }: Props) {
  const [failedSrc, setFailedSrc] = useState('');
  const url = src ? assetUrl(src) : '';
  const showImage = Boolean(url && failedSrc !== url);

  return showImage ? (
    <img
      className={className}
      src={url}
      alt={name}
      loading="lazy"
      onError={() => setFailedSrc(url)}
    />
  ) : (
    <span className={className ? `${className} menu-image-fallback` : 'menu-image-fallback'} role="img" aria-label={`${name} image unavailable`}>
      {isVeg ? '🥗' : '🍗'}
    </span>
  );
}
