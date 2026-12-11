import { render } from 'preact';
import { ITEMS, PETS } from '../src/content';
import { PetView } from '../src/pets/PetView';
import { stillMoments } from '../src/pets/behavior';
import { ItemIcon } from '../src/pets/outfits';
import { POSE_IDS } from '../src/pets/poses';
import { RoomBackdrop } from '../src/pets/room';
import './pets.css';

declare global {
  interface Window { __PET_SHOTS__?: string[]; }
}

export const PET_SHOTS = ['shot=breeds', 'shot=v2-breeds', 'shot=actions', 'shot=clothes', 'shot=icons', 'shot=closeup', 'shot=room'] as const;
export type PetShot = 'breeds' | 'v2-breeds' | 'actions' | 'clothes' | 'icons' | 'closeup' | 'room';
window.__PET_SHOTS__ = [...PET_SHOTS];

const CLOTHES = ['beret', 'scarf', 'sweater', 'cape'] as const;
const CLOTH_POSES = ['sit', 'lie', 'sleep', 'belly'] as const;
const CLOTH_BREEDS = ['orange', 'calico', 'tuxedo'] as const;

function parseShot(value: string | null): PetShot {
  if (value === 'v2-breeds' || value === 'actions' || value === 'clothes' || value === 'icons' || value === 'closeup' || value === 'room') return value;
  return 'breeds';
}

function Breeds() {
  return (
    <div>
      <h2>七个品种 · 坐姿</h2>
      <div class="row">
        {PETS.slice(0, 7).map(pet => (
          <div class="cell" key={pet.breed}>
            <PetView breed={pet.breed} pose="sit" title={pet.defaultName} />
            <div>{pet.defaultName}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Actions() {
  return (
    <div>
      <h2>橘猫 · 全部动作</h2>
      <div class="row">
        {POSE_IDS.map(id => (
          <div class="cell" key={id}>
            <PetView breed="orange" pose={id} title={id} />
            <div>{id}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function V2Breeds() {
  return <div><h2>第二版 · 十四个新品种</h2><div class="row v2-grid">
    {PETS.slice(7).map(pet => <div class="cell" key={pet.breed}>
      <PetView breed={pet.breed} pose="sit" title={pet.defaultName} /><div>{pet.defaultName}</div>
    </div>)}
  </div></div>;
}

function Clothes() {
  return (
    <div>
      <h2>衣服贴合</h2>
      {CLOTH_BREEDS.map(breed => (
        <div class="row" key={breed}>
          {CLOTH_POSES.map(pose => (
            <div class="cell" key={`${breed}-${pose}`}>
              <PetView
                breed={breed}
                pose={pose}
                outfit={{ head: 'beret', neck: 'scarf', body: pose === 'belly' ? 'cape' : 'sweater' }}
                title={`${breed} ${pose}`}
              />
            </div>
          ))}
        </div>
      ))}
      <div class="row">
        {CLOTHES.map(id => (
          <div class="cell" key={id}><ItemIcon itemId={id} /><div>{id}</div></div>
        ))}
      </div>
    </div>
  );
}

function Icons() {
  return (
    <div>
      <h2>商品图标</h2>
      <div class="row">
        {ITEMS.map(item => (
          <div class="cell" key={item.id}>
            <ItemIcon itemId={item.id} />
            <div>{item.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Closeup() {
  return (
    <div class="cell big">
      <PetView breed="orange" pose="sit" outfit={{ head: null, neck: 'scarf', body: null }} title="橘子 · 条纹围巾" />
    </div>
  );
}

function Room() {
  const pets = PETS.slice(0, 3);
  const moments = stillMoments(3);
  return (
    <div class="room">
      <RoomBackdrop />
      {['tower', 'box', 'yarn', 'wand'].map(id => {
        const at = id === 'tower' ? { x: 16, y: 62 } : id === 'box' ? { x: 80, y: 72 } : id === 'yarn' ? { x: 40, y: 84 } : { x: 64, y: 60 };
        return <div class="toy" key={id} style={{ left: `${at.x}%`, top: `${at.y}%` }}><ItemIcon itemId={id} /></div>;
      })}
      {pets.map((pet, i) => {
        const m = moments[i]!;
        return (
          <div class="actor" key={pet.breed} style={{ left: `${m.x}%`, top: `${m.y}%`, transform: `translate(-50%, -100%) scale(${m.scale})` }}>
            <PetView breed={pet.breed} pose="sit" outfit={i === 0 ? { neck: 'scarf' } : i === 1 ? { head: 'beret' } : { neck: 'bowtie' }} title={pet.defaultName} />
          </div>
        );
      })}
    </div>
  );
}

function Shot() {
  const shot = parseShot(new URLSearchParams(location.search).get('shot'));
  return (
    <div id="shot" data-ready="true" data-shot={shot}>
      {shot === 'breeds' && <Breeds />}
      {shot === 'v2-breeds' && <V2Breeds />}
      {shot === 'actions' && <Actions />}
      {shot === 'clothes' && <Clothes />}
      {shot === 'icons' && <Icons />}
      {shot === 'closeup' && <Closeup />}
      {shot === 'room' && <Room />}
    </div>
  );
}

render(<Shot />, document.getElementById('lab')!);
