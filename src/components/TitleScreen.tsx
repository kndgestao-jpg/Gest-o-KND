import React from 'react';

interface TitleScreenProps {
  hasSave: boolean;
  onStartNew: () => void;
  onContinue: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSave,
  onStartNew,
  onContinue,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-8 md:p-12">
      {/* Upper-left calm negative-space lockup over live 2.5D office */}
      <div className="max-w-md pointer-events-auto">
        <div
          className="inline-block rounded-2xl p-6 md:p-7"
          style={{
            backgroundColor: 'rgba(252, 248, 240, 0.92)',
            border: '1px solid rgba(110, 88, 64, 0.22)',
            boxShadow: '0 14px 36px rgba(45, 34, 22, 0.14)',
          }}
        >
          {/* Bespoke inline SVG crest emblem */}
          <div className="mb-3 flex items-center gap-3">
            <svg
              width="44"
              height="44"
              viewBox="0 0 44 44"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="3"
                y="3"
                width="38"
                height="38"
                rx="10"
                fill="#2f6e52"
                stroke="#1e4936"
                strokeWidth="2"
              />
              <path
                d="M12 27L22 14L32 27H12Z"
                fill="#f5ecd8"
                stroke="#1e4936"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <rect x="17" y="23" width="10" height="7" rx="1.5" fill="#d8a258" />
              <circle cx="22" cy="19.5" r="2.2" fill="#2f6e52" />
            </svg>
            <div className="text-left">
              <h1
                className="text-3xl md:text-4xl font-bold leading-none tracking-tight text-[#2b241d]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Business Life
              </h1>
              <span className="mt-1 block text-xs font-semibold tracking-wider text-[#5b7465]">
                Edição Escritório · 2.5D
              </span>
            </div>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#5b4d3f]">
            Comece com uma mesa e um notebook, entregue sistemas para clientes
            empresariais, contrate programadores e expanda seu estúdio.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={hasSave ? onContinue : onStartNew}
              className="cozy-btn-primary rounded-lg px-6 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {hasSave ? 'Continuar' : 'Começar'}
            </button>
            {hasSave && (
              <button
                type="button"
                onClick={onStartNew}
                className="cozy-btn-secondary rounded-lg px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                Novo jogo
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="flex justify-center">
        <p
          className="text-xs font-medium tracking-wide text-[#2b241d]"
          style={{ textShadow: '0 1px 0 rgba(255,252,245,0.9)' }}
        >
          Clique esquerdo: caminhar e interagir · Roda do mouse: zoom · P: pausar · M: som
        </p>
      </div>
    </div>
  );
};
