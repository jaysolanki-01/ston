import React, { useState } from 'react';
import { User } from '../../types';

interface UserAvatarProps {
  user: Pick<User, 'id' | 'name' | 'avatar' | 'role'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

/**
 * Dedicated UserAvatar component
 * Features custom vector portrait for Jay (Owner of Sarvopaya)
 * depicting him with his distinct black-frame glasses, wavy hair, light moustache,
 * and beige/cream striped collared executive shirt.
 */
const initialsOf = (name: string) => {
  const parts = name.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};
// Soft, readable tints; the same person always gets the same colour.
const TINTS = ['bg-blue-100 text-blue-800', 'bg-emerald-100 text-emerald-800', 'bg-violet-100 text-violet-800', 'bg-amber-100 text-amber-900', 'bg-rose-100 text-rose-800', 'bg-cyan-100 text-cyan-800'];
const tintOf = (key: string) => TINTS[[...key].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];

export const UserAvatar: React.FC<UserAvatarProps> = ({
  user,
  size = 'md',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const isJay = user.id === 'user-admin' || user.name.toLowerCase().includes('jay');

  const dimension = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-lg',
  }[size];

  if (isJay) {
    return (
      <div
        className={`relative inline-block rounded-full overflow-hidden border-2 border-slate-200/90 shadow-2xs shrink-0 select-none bg-[#EDE8E3] ${dimension} ${className}`}
        title="Jay · Founder & Owner of Sarvopaya"
      >
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Office backdrop with warm horizontal texture */}
          <rect width="100" height="100" fill="#E5DFD7" />
          <line x1="0" y1="20" x2="100" y2="20" stroke="#DDD5CA" strokeWidth="0.8" />
          <line x1="0" y1="35" x2="100" y2="35" stroke="#DDD5CA" strokeWidth="0.8" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="#DDD5CA" strokeWidth="0.8" />
          <line x1="65" y1="0" x2="65" y2="60" stroke="#D3C9BC" strokeWidth="1.2" />

          {/* Executive high-back black leather chair */}
          <path
            d="M 14 42 C 14 36 22 34 32 34 L 35 70 L 10 70 Z"
            fill="#23272E"
          />
          <path
            d="M 18 42 C 18 38 22 36 28 36"
            stroke="#94A3B8"
            strokeWidth="1"
            strokeDasharray="2 1.5"
            fill="none"
          />

          {/* Shoulders & Striped Collared Shirt */}
          {/* Shirt base */}
          <path
            d="M 15 100 C 18 78 30 70 50 70 C 70 70 82 78 85 100 Z"
            fill="#F6F3EE"
          />
          {/* Beige/Cream Vertical Stripes */}
          <path d="M 32 72 L 28 100" stroke="#D9CEBF" strokeWidth="2.5" />
          <path d="M 40 70 L 38 100" stroke="#D9CEBF" strokeWidth="2.5" />
          <path d="M 48 70 L 48 100" stroke="#D9CEBF" strokeWidth="2.5" />
          <path d="M 56 70 L 56 100" stroke="#D9CEBF" strokeWidth="2.5" />
          <path d="M 64 70 L 66 100" stroke="#D9CEBF" strokeWidth="2.5" />
          <path d="M 72 72 L 76 100" stroke="#D9CEBF" strokeWidth="2.5" />

          {/* Shirt Placket & Buttons */}
          <rect x="47.5" y="70" width="5" height="30" fill="#EFECE6" />
          <circle cx="50" cy="78" r="1.2" fill="#C5BDB0" />
          <circle cx="50" cy="88" r="1.2" fill="#C5BDB0" />
          <circle cx="50" cy="98" r="1.2" fill="#C5BDB0" />

          {/* Open Shirt Collar */}
          <path
            d="M 42 66 L 33 74 L 46 75 Z"
            fill="#FFFFFF"
            stroke="#D9CEBF"
            strokeWidth="0.8"
          />
          <path
            d="M 58 66 L 67 74 L 54 75 Z"
            fill="#FFFFFF"
            stroke="#D9CEBF"
            strokeWidth="0.8"
          />

          {/* Neck with subtle warm skin tone */}
          <rect x="44" y="55" width="12" height="15" fill="#D89A6A" rx="2" />
          <path d="M 46 64 C 48 67 52 67 54 64" fill="#C68555" />

          {/* Head & Jawline (Indian Skin Tone) */}
          <path
            d="M 33 38 C 33 24 67 24 67 38 C 67 52 59 62 50 63 C 41 62 33 52 33 38 Z"
            fill="#E0A373"
          />

          {/* Ears */}
          <path d="M 31 38 C 31 34 33 34 33 42 C 33 46 31 46 31 38 Z" fill="#D39263" />
          <path d="M 69 38 C 69 34 67 34 67 42 C 67 46 69 46 69 38 Z" fill="#D39263" />

          {/* Stylish Thick Black Glasses */}
          {/* Left Lens Frame */}
          <rect
            x="34.5"
            y="33"
            width="13.5"
            height="11"
            rx="2.5"
            fill="#FFFFFF"
            fillOpacity="0.2"
            stroke="#181A1F"
            strokeWidth="2.2"
          />
          {/* Right Lens Frame */}
          <rect
            x="52"
            y="33"
            width="13.5"
            height="11"
            rx="2.5"
            fill="#FFFFFF"
            fillOpacity="0.2"
            stroke="#181A1F"
            strokeWidth="2.2"
          />
          {/* Glasses Bridge */}
          <path d="M 48 36.5 L 52 36.5" stroke="#181A1F" strokeWidth="2.2" strokeLinecap="round" />
          {/* Temples */}
          <path d="M 34.5 35 L 31 36" stroke="#181A1F" strokeWidth="1.8" />
          <path d="M 65.5 35 L 69 36" stroke="#181A1F" strokeWidth="1.8" />

          {/* Eyes behind lenses */}
          <ellipse cx="41.5" cy="38.5" rx="2.4" ry="1.6" fill="#261A13" />
          <circle cx="42" cy="38" r="0.6" fill="#FFFFFF" />
          <ellipse cx="58.5" cy="38.5" rx="2.4" ry="1.6" fill="#261A13" />
          <circle cx="59" cy="38" r="0.6" fill="#FFFFFF" />

          {/* Eyebrows */}
          <path d="M 36 31 Q 41.5 29.5 47 31" stroke="#1C1815" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M 53 31 Q 58.5 29.5 64 31" stroke="#1C1815" strokeWidth="1.6" strokeLinecap="round" />

          {/* Nose */}
          <path d="M 50 38 L 48.5 45 L 51.5 45" stroke="#B87747" strokeWidth="1.2" strokeLinecap="round" fill="none" />

          {/* Neat Light Moustache */}
          <path
            d="M 44.5 48.5 Q 47 47.5 50 48.5 Q 53 47.5 55.5 48.5 Q 50 50.5 44.5 48.5 Z"
            fill="#231B15"
          />

          {/* Gentle Confident Smile */}
          <path
            d="M 45 52.5 Q 50 55 55 52.5"
            stroke="#8E4E2C"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Signature Wavy Up-styled Dark Hair */}
          <path
            d="M 32 34 C 31 24 35 15 46 15 C 54 13 62 16 66 22 C 70 28 69 34 68 36 C 66 32 64 26 56 25 C 47 24 43 27 38 29 C 34 30 32 32 32 34 Z"
            fill="#1B1714"
          />
          {/* Hair volume and tufts */}
          <path
            d="M 36 26 C 36 17 44 14 52 14 C 61 14 67 19 66 26 C 62 21 54 19 46 20 C 40 21 37 23 36 26 Z"
            fill="#2A2420"
          />
          <path
            d="M 42 16 C 47 13 54 14 58 17"
            stroke="#3C332E"
            strokeWidth="1"
            fill="none"
          />
        </svg>
      </div>
    );
  }

  // Standard Rep Avatar
  return (
    <div
      className={`relative inline-block rounded-full overflow-hidden border border-slate-200 shadow-2xs shrink-0 select-none bg-slate-100 ${dimension} ${className}`}
    >
      {user.avatar && !imgFailed ? (
        <img
          src={user.avatar}
          alt={user.name}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          className={`w-full h-full flex items-center justify-center font-semibold ${tintOf(user.id || user.name)}`}
          role="img"
          aria-label={user.name}
        >
          {initialsOf(user.name)}
        </div>
      )}
    </div>
  );
};
