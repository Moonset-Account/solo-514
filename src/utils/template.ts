import mustache from 'mustache';
import { createError, ErrorCode } from './errors';

export interface TemplateVariable {
  name: string;
  type: 'string' | 'number' | 'date' | 'boolean';
  required: boolean;
  description?: string;
  defaultValue?: any;
}

export interface RenderContext {
  patient?: {
    name: string;
    phone: string;
    patientNo: string;
    [key: string]: any;
  };
  followUp?: {
    title: string;
    scheduledAt: string;
    type: string;
    [key: string]: any;
  };
  clinic?: {
    name: string;
    phone: string;
    address: string;
    [key: string]: any;
  };
  [key: string]: any;
}

export class TemplateRenderer {
  public validateVariables(
    content: string,
    variables: TemplateVariable[],
    context: RenderContext
  ): { valid: boolean; missing: string[] } {
    const variablePattern = /\{\{\s*([^{}]+)\s*\}\}/g;
    const matches = content.match(variablePattern) || [];
    const usedVariables = matches.map((m) => m.replace(/\{\{\s*|\s*\}\}/g, ''));

    const missing: string[] = [];

    for (const variable of variables) {
      if (variable.required) {
        const value = this.getNestedValue(context, variable.name);
        if (value === undefined || value === null || value === '') {
          missing.push(variable.name);
        }
      }
    }

    return {
      valid: missing.length === 0,
      missing,
    };
  }

  public render(content: string, context: RenderContext): string {
    try {
      return mustache.render(content, context);
    } catch (error) {
      throw createError(
        ErrorCode.TEMPLATE_RENDER_FAILED,
        '模板渲染失败',
        { error: (error as Error).message }
      );
    }
  }

  public extractVariables(content: string): string[] {
    const variablePattern = /\{\{\s*([^{}]+)\s*\}\}/g;
    const matches = content.match(variablePattern) || [];
    return matches.map((m) => m.replace(/\{\{\s*|\s*\}\}/g, ''));
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, key) => {
      if (acc === null || acc === undefined) return undefined;
      return acc[key];
    }, obj);
  }
}

export const templateRenderer = new TemplateRenderer();
