import { mapSelectedDatasetsToIds } from '@fastgpt/global/common/workflow/input';
import {
  getSelectedInputRenderType,
  getWorkflowDatasetFilterInputKind,
  isLegacyWorkflowDatasetFilterReference,
  nodeInputIsReference
} from '@fastgpt/global/common/workflow/reference';
import { formatCollectionFilterMatchParam } from '@fastgpt/global/core/dataset/search/tagFilter/normalizer';
import { isDatasetTagFilterValue } from '@fastgpt/global/core/dataset/search/tagFilter/type';
import {
  FlowNodeInputTypeEnum,
  type FlowNodeTypeEnum
} from '@fastgpt/global/core/workflow/node/constant';
import { NodeInputKeyEnum } from '@fastgpt/global/core/workflow/constants';
import { SystemToolSecretInputTypeEnum } from '@fastgpt/global/core/app/tool/systemTool/constants';
import type { FlowNodeInputItemType } from '@fastgpt/global/core/workflow/type/io';

/** 校验识别引用控件和旧版整项标签筛选引用，其他控件的字面量数组保留原义。 */
export const isWorkflowInputReferenceForValidation = ({
  input,
  flowNodeType,
  value
}: {
  input: FlowNodeInputItemType;
  flowNodeType: FlowNodeTypeEnum;
  value: unknown;
}) =>
  nodeInputIsReference(input) ||
  (getWorkflowDatasetFilterInputKind(input, flowNodeType) === 'direct' &&
    isLegacyWorkflowDatasetFilterReference(value));

/**
 * 选择知识库契约是否声明为 datasetId 字符串数组。
 * 系统工具契约仍可能声明选择器对象数组（datasetId + 可选展示快照），此时不能折叠成 id。
 */
const isDatasetIdArraySchema = (schema: Record<string, unknown>) => {
  const items = schema.items as { type?: string | string[] } | undefined;
  const type = Array.isArray(items?.type) ? items.type : [items?.type];
  return type.includes('string');
};

/**
 * 将编辑态输入投影为校验使用的运行时值，不修改原对象。
 * 标签过滤空条件视为空字符串；平台授权移除不消费的 value，兼容旧表单残留。
 * 手动凭证及其他字段保留原样，继续由严格 Schema 校验。
 */
export const getWorkflowInputValueForValidation = ({
  input,
  value
}: {
  input: FlowNodeInputItemType;
  value: unknown;
}): unknown => {
  if (
    input.key === NodeInputKeyEnum.systemInputConfig &&
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'type' in value &&
    value.type === SystemToolSecretInputTypeEnum.system &&
    'value' in value
  ) {
    const { value: _unusedValue, ...config } = value;
    return config;
  }
  if (
    (input.key === NodeInputKeyEnum.collectionFilterMatch ||
      getSelectedInputRenderType(input) === FlowNodeInputTypeEnum.datasetTagFilter) &&
    isDatasetTagFilterValue(value)
  ) {
    return formatCollectionFilterMatchParam({ value }) ?? '';
  }
  if (
    getSelectedInputRenderType(input) === FlowNodeInputTypeEnum.selectDataset &&
    input.customJsonSchema &&
    isDatasetIdArraySchema(input.customJsonSchema) &&
    Array.isArray(value)
  ) {
    return mapSelectedDatasetsToIds(value);
  }
  return value;
};
