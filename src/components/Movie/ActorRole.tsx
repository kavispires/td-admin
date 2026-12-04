import { ColumnHeightOutlined, ColumnWidthOutlined, ManOutlined, WomanOutlined } from '@ant-design/icons';
import { ImageCard } from '@components/Images/ImageCard';
import { SuspectImageCard } from '@components/Suspects/SuspectImageCard';
import { useCardWidth } from '@hooks/useCardWidth';
import { Tag, Typography } from 'antd';
import type { FeatureFilmRole } from './FeatureFilmViewV2';

type ActorRoleProps = {
  /** Role and selected actor to display. */
  role: FeatureFilmRole;
  /** Language used for the role title. */
  language: Language;
};

export function ActorRole({ role, language }: ActorRoleProps) {
  const [cardWidth, ref] = useCardWidth(8);

  return (
    <div
      key={role.id}
      ref={ref}
    >
      <Typography.Title level={3}>{role.title[language]}</Typography.Title>
      <div className="suspect">
        <SuspectImageCard
          cardId={role.actor.id}
          cardWidth={cardWidth}
          className="suspect__image"
          variant="gb"
        />

        <div className="suspect__name">
          <div>
            <Tag>{role.actor.id}</Tag>
          </div>
          <div>
            🇧🇷 {role.actor.name.pt}, {role.persona.pt}
          </div>
          <div>
            🇺🇸 {role.actor.name.en}, {role.persona.en}
          </div>
          <div className="suspect__info">
            <div>
              <div>
                {role.actor.gender === 'male' ? <ManOutlined /> : <WomanOutlined />} {role.actor.age}
              </div>
              <div>
                <em>{role.actor.race}</em>
              </div>
            </div>
            <div>
              <ColumnWidthOutlined />
              <br />
              {role.actor.build}
            </div>
            <div>
              <ColumnHeightOutlined />
              <br />
              {role.actor.height}
            </div>
          </div>
        </div>
      </div>

      <br />
      <strong>Traits:</strong>
      <ul>
        {role.traits.map((trait) => (
          <li key={trait}>{trait}</li>
        ))}
      </ul>
    </div>
  );
}
