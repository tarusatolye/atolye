import React from "react";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import { AyarBolumu, Dugme, Kart } from "./ayarlar";

export interface AracTanimi<T extends string> {
  id: T;
  baslik: string;
  aciklama: string;
  ikon: LucideIcon;
}

interface HubProps<T extends string> {
  baslik: string;
  aciklama: string;
  araclar: Array<AracTanimi<T>>;
  onSec: (id: T) => void;
}

export function AracKatalogu<T extends string>({ baslik, araclar, onSec }: HubProps<T>) {
  return (
    <div className="at-stack">
      <AyarBolumu baslik={baslik}>
        <div className="at-hub-grid">
          {araclar.map((a) => {
            const Ikon = a.ikon;
            return (
              <Kart key={a.id} className="at-arac-oge">
                <div className="at-hub-head">
                  <Ikon size={32} strokeWidth={1.75} />
                </div>
                <Dugme gorunum="birincil" onClick={() => onSec(a.id)}>
                  {a.baslik}
                </Dugme>
              </Kart>
            );
          })}
        </div>
      </AyarBolumu>
    </div>
  );
}

interface UstProps {
  grupBaslik: string;
  aracBaslik: string;
  aracAciklama: string;
  onGeri: () => void;
}

export const AracUstBar: React.FC<UstProps> = ({ grupBaslik, aracBaslik, aracAciklama, onGeri }) => (
  <AyarBolumu baslik={aracBaslik} aciklama={aracAciklama}>
    <div className="at-toolbar">
      <Dugme gorunum="ikincil" simge={ArrowLeft} onClick={onGeri}>
        {grupBaslik}
      </Dugme>
    </div>
  </AyarBolumu>
);
