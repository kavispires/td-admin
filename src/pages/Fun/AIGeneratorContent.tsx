import { useGenerativeContent } from '@hooks/useGenerativeContent';
import ReactJsonView from '@microlink/react-json-view';
import { Alert, Button, Input, Space } from 'antd';
import { useMemo, useState } from 'react';

export function AIGeneratorContent() {
  const [prompt, setPrompt] = useState('What is the capital of France?');
  const { data, isPending, isError, error, mutate } = useGenerativeContent();
  const parsed = useMemo(() => {
    if (!data) return { value: null, error: null };
    try {
      const value: unknown = JSON.parse(data);
      if (value === null || typeof value !== 'object') {
        throw new Error('Expected the AI response to be a JSON object or array');
      }
      return { value, error: null };
    } catch (parseError) {
      return {
        value: null,
        error: parseError instanceof Error ? parseError.message : 'Invalid JSON response',
      };
    }
  }, [data]);

  return (
    <Space
      style={{ width: '100%' }}
      vertical
    >
      <Input.TextArea
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Enter your prompt here..."
        rows={4}
        value={prompt}
      />
      <Button
        loading={isPending}
        onClick={() => mutate(prompt)}
      >
        Fetch AI Response
      </Button>

      {(isError || parsed.error) && (
        <Alert
          description={error?.message ?? parsed.error}
          title="AI Error"
          type="error"
        />
      )}

      {parsed.value && (
        <ReactJsonView
          src={parsed.value}
          theme="twilight"
        />
      )}
    </Space>
  );
}
