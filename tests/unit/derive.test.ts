import { describe, it, expect } from 'vitest';
import {
  slugify,
  tokensToCssVars,
  inferProjectCategory,
} from '../../src/lib/derive.js';

describe('slugify', () => {
  it('lowercases and hyphenates a simple phrase', () => {
    // Arrange / Act
    const result = slugify('Hello World');

    // Assert
    expect(result).toBe('hello-world');
  });

  it('collapses runs of whitespace and trims leading/trailing hyphens', () => {
    // Arrange / Act
    const result = slugify('  Trim   Spaces  ');

    // Assert
    expect(result).toBe('trim-spaces');
  });

  it('strips diacritics via NFKD normalization', () => {
    // Arrange / Act
    const result = slugify('Café — résumé');

    // Assert
    expect(result).toBe('cafe-resume');
  });

  it('returns an empty string when given an empty string', () => {
    // Arrange / Act
    const result = slugify('');

    // Assert
    expect(result).toBe('');
  });

  it('returns an empty string when input has no alphanumeric characters', () => {
    // Arrange / Act
    const result = slugify('___');

    // Assert
    expect(result).toBe('');
  });
});

describe('tokensToCssVars', () => {
  it('flattens a single-level nested object into CSS custom properties', () => {
    // Arrange
    const meta = { colors: { primary: '#fff', secondary: '#000' } };

    // Act
    const result = tokensToCssVars(meta);

    // Assert
    expect(result).toEqual({
      '--colors-primary': '#fff',
      '--colors-secondary': '#000',
    });
  });

  it('recurses through nested objects to flatten them with a dashed path', () => {
    // Arrange
    const meta = { typography: { font: { family: 'Inter', size: '16px' } } };

    // Act
    const result = tokensToCssVars(meta);

    // Assert
    expect(result).toEqual({
      '--typography-font-family': 'Inter',
      '--typography-font-size': '16px',
    });
  });

  it('skips top-level primitives and arrays, only flattening objects', () => {
    // Arrange
    const meta = {
      version: '1.0',
      tags: ['a', 'b'],
      colors: { primary: '#fff' },
    };

    // Act
    const result = tokensToCssVars(meta);

    // Assert
    expect(result).toEqual({ '--colors-primary': '#fff' });
  });
});

describe('inferProjectCategory', () => {
  it('returns "commerce" when hasShop is true', () => {
    // Arrange / Act
    const result = inferProjectCategory({ hasShop: true });

    // Assert
    expect(result).toBe('commerce');
  });

  it('returns "productivity" when hasDashboard is true', () => {
    // Arrange / Act
    const result = inferProjectCategory({ hasDashboard: true });

    // Assert
    expect(result).toBe('productivity');
  });

  it('returns "docs" when only hasDocs is true', () => {
    // Arrange / Act
    const result = inferProjectCategory({ hasDocs: true });

    // Assert
    expect(result).toBe('docs');
  });

  it('returns undefined when no signals are present', () => {
    // Arrange / Act
    const result = inferProjectCategory({});

    // Assert
    expect(result).toBeUndefined();
  });

  it('prefers commerce over productivity when both shop and dashboard are present', () => {
    // Arrange / Act
    const result = inferProjectCategory({ hasShop: true, hasDashboard: true });

    // Assert
    expect(result).toBe('commerce');
  });
});
