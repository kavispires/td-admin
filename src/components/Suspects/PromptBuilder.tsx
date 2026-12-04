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

    copyToClipboard(prompt);
  };

  return (
    <Button
      aria-label="Copy description prompt"
      onClick={handleClick}
      size="small"
    >
      <OpenAIOutlined />
    </Button>
  );
}
