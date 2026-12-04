import { OpenAIOutlined } from '@ant-design/icons';
import { useCopyToClipboardFunction } from '@hooks/useCopyToClipboardFunction';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { Button } from 'antd';

type DescriptionPromptButtonProps = {
  suspect: SuspectCardData;
  extendedInfo: SuspectExtendedInfoData;
};

export function DescriptionPromptButton({ suspect, extendedInfo }: DescriptionPromptButtonProps) {
  const copyToClipboard = useCopyToClipboardFunction();

  const handleClick = () => {
    let prompt = '';

    if (suspect.persona.en) {
      prompt += `This one is: "${suspect.persona.en}" `;
    }

    prompt += `Here is some info about the character: ${extendedInfo?.prompt}`;

    if (extendedInfo.economicClass) {
      prompt += `(${extendedInfo.economicClass} class)`;
    }
    if (extendedInfo.educationLevel) {
      prompt += `(${extendedInfo.educationLevel} education)`;
    }
    if (extendedInfo.sexualOrientation) {
      prompt += `(${extendedInfo.sexualOrientation})`;
    }

    copyToClipboard(prompt);
  };

  return (
    <Button
      onClick={handleClick}
      size="small"
    >
      <OpenAIOutlined />
    </Button>
  );
}
