/**
 * A scene dataset holds sample variable/payload/link values for preview rendering.
 */
export interface SceneDataset {
  id: string;
  name: string;
  variableValues: Record<string, string>;
  payloadValues: Record<string, any>;
  linkValues: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface MailyEnvelopeMeta {
  datasets: SceneDataset[];
  activeDatasetId: string | null;
}

export interface MailyEnvelope {
  type: string;
  content: any[];
  __maily_meta?: MailyEnvelopeMeta;
  [key: string]: any;
}
