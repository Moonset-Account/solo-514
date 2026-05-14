export interface TemplateVariable {
  type: string;
  required: boolean;
  description: string;
}

export interface RenderResult {
  success: boolean;
  content?: string;
  subject?: string;
  missingVariables?: string[];
  errors?: string[];
}

export function renderTemplate(
  templateContent: string,
  templateSubject: string | null,
  variables: Record<string, string>,
  variableDefinitions: Record<string, TemplateVariable>
): RenderResult {
  const errors: string[] = [];
  const missingVariables: string[] = [];

  for (const [key, def] of Object.entries(variableDefinitions)) {
    if (def.required && !variables[key]) {
      missingVariables.push(key);
      errors.push(`缺少必填变量: ${key} (${def.description})`);
    }
  }

  if (errors.length > 0) {
    return {
      success: false,
      missingVariables,
      errors,
    };
  }

  let content = templateContent;
  for (const [key, value] of Object.entries(variables)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
    content = content.replace(regex, value);
  }

  let subject: string | undefined;
  if (templateSubject) {
    subject = templateSubject;
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      subject = subject.replace(regex, value);
    }
  }

  return {
    success: true,
    content,
    subject,
  };
}

export function extractVariablesFromContent(content: string): string[] {
  const regex = /{{\s*(\w+)\s*}}/g;
  const matches: string[] = [];
  let match;

  while ((match = regex.exec(content)) !== null) {
    if (!matches.includes(match[1])) {
      matches.push(match[1]);
    }
  }

  return matches;
}
