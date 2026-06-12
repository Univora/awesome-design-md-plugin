import { describe, it, expect } from 'vitest';
import { render } from '../../src/lib/template.js';

describe('render', () => {
  it('substitutes a single variable', () => {
    // Arrange
    const tmpl = 'Hello, {{name}}!';
    const vars = { name: 'World' };

    // Act
    const { output, missing } = render(tmpl, vars);

    // Assert
    expect(output).toBe('Hello, World!');
    expect(missing).toEqual([]);
  });

  it('leaves a missing variable verbatim and reports it in missing', () => {
    // Arrange
    const tmpl = 'Hello, {{name}}';
    const vars: Record<string, unknown> = {};

    // Act
    const { output, missing } = render(tmpl, vars);

    // Assert
    // Placeholder is left intact so callers can spot unrendered slots at a glance.
    expect(output).toBe('Hello, {{name}}');
    expect(missing).toEqual(['name']);
  });

  it('substitutes multiple variables in one template', () => {
    // Arrange
    const tmpl = '{{a}} and {{b}}';
    const vars = { a: '1', b: '2' };

    // Act
    const { output, missing } = render(tmpl, vars);

    // Assert
    expect(output).toBe('1 and 2');
    expect(missing).toEqual([]);
  });

  it('resolves a nested dot path by walking the object', () => {
    // Arrange
    const tmpl = '{{user.name}}';
    const vars = { user: { name: 'Ada' } };

    // Act
    const { output, missing } = render(tmpl, vars);

    // Assert
    expect(output).toBe('Ada');
    expect(missing).toEqual([]);
  });
});
