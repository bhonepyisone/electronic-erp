import React from 'react';

const loadIndexes = Array.from({ length: 9 }, (_, index) => index + 1);

type LoaderSize = 'xs' | 'sm' | 'md' | 'lg';

const sizeConfig: Record<LoaderSize, { scale: number; frame: string }> = {
  xs: { scale: 0.28, frame: 'h-10 w-10' },
  sm: { scale: 0.48, frame: 'h-16 w-16' },
  md: { scale: 0.98, frame: 'h-44 w-44 sm:h-48 sm:w-48' },
  lg: { scale: 1.22, frame: 'h-56 w-56 sm:h-64 sm:w-64' },
};

const UniversalLoader: React.FC<{
  size?: LoaderSize;
  centered?: boolean;
  className?: string;
  label?: string | null;
}> = ({ size = 'md', centered = true, className = '', label = null }) => {
  const config = sizeConfig[size];

  return (
    <div className={`${centered ? 'flex w-full flex-col items-center justify-center text-center' : 'inline-flex flex-col items-center justify-center'} ${className}`}>
      <div className={`${config.frame} relative mx-auto flex-none overflow-visible`} aria-hidden="true">
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="square-flow-loader"
            style={{ transform: `scale(${config.scale})` }}
          >
            {loadIndexes.map((index) => (
              <div
                key={index}
                className={`load-square load${index}`}
              />
            ))}
          </div>
        </div>
      </div>

      {label ? <p className="mt-4 text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p> : null}

      <style>{`
        .square-flow-loader {
          position: relative;
          width: 7.2em;
          height: 7.2em;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-left: -0.65em;
          transform-origin: center center;
          background: transparent;
        }

        .load-square {
          position: absolute;
          margin-right: 1em;
          width: 1.2em;
          height: 1.2em;
          border-radius: 6px;
          background-color: white;
        }

        .load1 {
          box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
        }

        .load2 {
          animation: 2s flow2 infinite;
        }

        .load3 {
          animation: 2s flow3 infinite;
        }

        .load4 {
          animation: 2s flow4 infinite;
        }

        .load5 {
          animation: 2s flow5 infinite;
        }

        .load6 {
          animation: 6s flow6 infinite;
        }

        .load7 {
          animation: 6s flow7 infinite;
        }

        .load8 {
          animation: 6s flow8 infinite;
        }

        .load9 {
          margin-right: 0;
          animation: 6s flow9 infinite;
        }

        @keyframes flow2 {
          50% {
            transform: translateX(3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          100% {
            transform: translateX(0em);
          }
        }

        @keyframes flow3 {
          50% {
            transform: translateX(-3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          100% {
            transform: translateX(0em);
          }
        }

        @keyframes flow4 {
          50% {
            transform: translateY(3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          100% {
            transform: translateY(0em);
          }
        }

        @keyframes flow5 {
          50% {
            transform: translateY(-3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          100% {
            transform: translateY(0em);
          }
        }

        @keyframes flow6 {
          30% {
            transform: translateX(3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          60% {
            transform: translateX(3em) translateY(-3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          100% {
            transform: translateX(0em) translateY(0em);
          }
        }

        @keyframes flow7 {
          30% {
            transform: translateX(-3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          60% {
            transform: translateX(-3em) translateY(3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          100% {
            transform: translateX(0em) translateY(0em);
          }
        }

        @keyframes flow8 {
          30% {
            transform: translateY(3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          60% {
            transform: translateY(3em) translateX(3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          100% {
            transform: translateX(0em) translateY(0em);
          }
        }

        @keyframes flow9 {
          30% {
            transform: translateY(-3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          60% {
            transform: translateY(-3em) translateX(-3em);
            box-shadow: 0 1px 7px rgba(0, 0, 0, 0.3);
          }

          100% {
            transform: translateX(0em) translateY(0em);
          }
        }
      `}</style>
    </div>
  );
};

export default UniversalLoader;
