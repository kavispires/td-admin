import { LanguageToggle } from '@components/Common/LanguageToggle';
import { SiderContent } from '@components/Layout';
import { useQueryParams } from '@hooks/useQueryParams';
import { DUAL_LANGUAGE_RESOURCES } from '@utils/resources-list';
import { Button, Form, Select } from 'antd';
import { useState } from 'react';

type ResourceSelectionFiltersProps = {
  /** Available resources to load. */
  resourceNames: string[];
};

type FormValues = {
  resourceName: string;
  language: string;
};

export function ResourceSelectionFilters({ resourceNames }: ResourceSelectionFiltersProps) {
  const { queryParams, addParams } = useQueryParams();
  const [form] = Form.useForm<FormValues>();
  const [currentResourceName, setCurrentResourceName] = useState(queryParams.get('resourceName') ?? '');
  const dualLanguageResources = DUAL_LANGUAGE_RESOURCES as readonly string[];

  const onFinish = (v: FormValues) => {
    const isDualLanguageResource = dualLanguageResources.includes(v.resourceName);

    addParams({
      language: isDualLanguageResource ? undefined : v.language,
      resourceName: v.resourceName,
    });
  };

  return (
    <SiderContent>
      <Form
        form={form}
        initialValues={{
          resourceName: queryParams.get('resourceName') ?? '',
          language: queryParams.get('language') ?? '',
        }}
        layout="vertical"
        onFinish={onFinish}
        size="small"
      >
        <Form.Item
          label="Resource"
          name="resourceName"
        >
          <Select
            onChange={(e: string) => setCurrentResourceName(e)}
            options={resourceNames.map((resourceName) => ({ value: resourceName, label: resourceName }))}
            style={{ minWidth: '150px' }}
            value={queryParams.get('resourceName')}
          />
        </Form.Item>
        <Form.Item
          label="Language"
          name="language"
        >
          <LanguageToggle disabled={dualLanguageResources.includes(currentResourceName)} />
        </Form.Item>
        <Form.Item>
          <Button
            htmlType="submit"
            type="primary"
          >
            Load
          </Button>
        </Form.Item>
      </Form>
    </SiderContent>
  );
}
