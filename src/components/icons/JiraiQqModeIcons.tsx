import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function ScreenIcon({ children, ...props }: IconProps) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            {...props}
        >
            <rect x="2" y="3" width="20" height="15" rx="2" />
            <path d="M12 18v3M8 21h8" />
            {children}
        </svg>
    );
}

export function EnterQqModeIcon(props: IconProps) {
    return (
        <ScreenIcon {...props}>
            <path
                fill="currentColor"
                fillRule="evenodd"
                stroke="none"
                d="M3 4h4a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z M3.75 6h3v1.5h-3Z M3.75 9h3v1.5h-3Z M3.75 12h3v1.5h-3Z"
            />
        </ScreenIcon>
    );
}

export function ExitQqModeIcon(props: IconProps) {
    return (
        <ScreenIcon {...props}>
            <rect x="5" y="6" width="14" height="9" rx="1" />
        </ScreenIcon>
    );
}
