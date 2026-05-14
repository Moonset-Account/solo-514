export function renderTemplate(template: string, variables: Record<string, any>): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`;
    const regex = new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    result = result.replace(regex, String(value ?? ''));
  }
  return result;
}

export function extractTemplateVariables(template: string): string[] {
  const regex = /\{\{(\w+)\}\}/g;
  const variables: string[] = [];
  let match;
  while ((match = regex.exec(template)) !== null) {
    if (!variables.includes(match[1])) {
      variables.push(match[1]);
    }
  }
  return variables;
}

export function validateTemplateVariables(template: string, variables: Record<string, any>): {
  valid: boolean;
  missing: string[];
  extra: string[];
} {
  const required = extractTemplateVariables(template);
  const provided = Object.keys(variables);
  const missing = required.filter(v => !provided.includes(v));
  const extra = provided.filter(v => !required.includes(v));
  return { valid: missing.length === 0, missing, extra };
}
