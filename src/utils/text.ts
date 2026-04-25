// ============================================
// Text Processing & TF-IDF Classifier
// ============================================

const STOP_WORDS = new Set([
  'a','an','and','are','as','at','be','by','for','from','has','he','in','is','it',
  'its','of','on','that','the','to','was','will','with','you','your','i','me','my',
  'we','our','us','this','these','those','have','had','do','does','did','can','could',
  'would','should','may','might','must','shall','am','been','being','have','having',
  'so','if','or','but','not','no','yes','up','out','down','off','over','under',
  'again','further','then','once','here','there','when','where','why','how','all',
  'any','both','each','few','more','most','other','some','such','only','own','same',
  'than','too','very','just','now','also','get','go','know','take','see','come',
  'make','say','want','use','work','like','time','way','man','day','thing','year',
  'people','good','new','first','last','long','great','little','old','right','big',
  'high','different','small','large','next','early','young','important','few','public',
  'bad','same','able','about','after','back','before','between','during','into',
  'through','above','below','up','down','out','off','over','under','again','further',
  'then','once','here','there','when','where','why','how','all','both','each','few',
  'more','most','other','some','such','no','nor','not','only','own','same','so',
  'than','too','very','can','will','just','don','should','now','d','ll','m','o',
  're','ve','y','ma','u','ain','aren','couldn','didn','doesn','hadn','hasn','haven',
  'isn','let','mustn','needn','shan','shouldn','wasn','weren','won','wouldn',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export function buildVocabulary(samples: string[]): string[] {
  const vocab = new Set<string>();
  samples.forEach((text) => {
    tokenize(text).forEach((word) => vocab.add(word));
  });
  return Array.from(vocab).sort();
}

export function computeTF(tokens: string[], vocab: string[]): number[] {
  const vec = new Array(vocab.length).fill(0);
  const total = tokens.length || 1;
  tokens.forEach((token) => {
    const idx = vocab.indexOf(token);
    if (idx !== -1) vec[idx]++;
  });
  return vec.map((c) => c / total);
}

export function computeIDF(documents: string[][], vocab: string[]): number[] {
  const N = documents.length || 1;
  return vocab.map((word) => {
    const docsWithWord = documents.filter((doc) => doc.includes(word)).length;
    return Math.log(N / (docsWithWord + 1)) + 1;
  });
}

export function computeTFIDF(
  text: string,
  vocab: string[],
  idf: number[]
): number[] {
  const tokens = tokenize(text);
  const tf = computeTF(tokens, vocab);
  return tf.map((t, i) => t * idf[i]);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

// ============================================
// Text KNN Classifier using TF-IDF
// ============================================
export class TextClassifier {
  private examples: { vector: number[]; label: number }[] = [];
  private labels: string[] = [];
  private vocab: string[] = [];
  private idf: number[] = [];
  private allTexts: string[] = [];

  setLabels(labels: string[]) {
    this.labels = labels;
  }

  addExample(text: string, _labelIndex: number) {
    this.allTexts.push(text);
  }

  buildVocabularyAndTrain() {
    this.vocab = buildVocabulary(this.allTexts);
    const docs = this.allTexts.map((t) => tokenize(t));
    this.idf = computeIDF(docs, this.vocab);
  }

  fit(samples: { text: string; label: number }[]) {
    this.allTexts = samples.map((s) => s.text);
    this.vocab = buildVocabulary(this.allTexts);
    const docs = this.allTexts.map((t) => tokenize(t));
    this.idf = computeIDF(docs, this.vocab);

    this.examples = samples.map((s) => ({
      vector: computeTFIDF(s.text, this.vocab, this.idf),
      label: s.label,
    }));
  }

  predict(text: string, k: number = 5, threshold: number = 0.25): { label: string; labelIndex: number; confidences: Record<string, number> } | null {
    if (this.examples.length === 0 || this.labels.length === 0 || this.vocab.length === 0) {
      return null;
    }

    const vector = computeTFIDF(text, this.vocab, this.idf);

    const similarities = this.examples.map((ex) => ({
      label: ex.label,
      similarity: cosineSimilarity(vector, ex.vector),
    }));

    similarities.sort((a, b) => b.similarity - a.similarity);
    const neighbors = similarities.slice(0, Math.min(k, similarities.length));

    // If all neighbors have very low similarity, return Unknown
    const maxSimilarity = neighbors[0]?.similarity || 0;
    if (maxSimilarity < 0.1) {
      const confidences: Record<string, number> = {};
      this.labels.forEach((label) => { confidences[label] = 0; });
      return { label: 'Unknown', labelIndex: -1, confidences };
    }

    const votes = new Map<number, number>();
    neighbors.forEach((n) => {
      votes.set(n.label, (votes.get(n.label) || 0) + n.similarity);
    });

    let bestLabel = -1;
    let bestScore = 0;
    votes.forEach((score, label) => {
      if (score > bestScore) {
        bestScore = score;
        bestLabel = label;
      }
    });

    const totalScore = Array.from(votes.values()).reduce((a, b) => a + b, 0) || 1;
    const confidences: Record<string, number> = {};
    this.labels.forEach((label, idx) => {
      const score = votes.get(idx) || 0;
      confidences[label] = score / totalScore;
    });

    const bestConfidence = confidences[this.labels[bestLabel]] || 0;
    if (bestConfidence < threshold || bestLabel === -1) {
      return null;
    }

    return {
      label: this.labels[bestLabel],
      labelIndex: bestLabel,
      confidences,
    };
  }

  exportModel(): string {
    return JSON.stringify({
      labels: this.labels,
      vocab: this.vocab,
      idf: this.idf,
      examples: this.examples,
    });
  }

  importModel(data: string) {
    const parsed = JSON.parse(data);
    this.labels = parsed.labels;
    this.vocab = parsed.vocab;
    this.idf = parsed.idf;
    this.examples = parsed.examples;
  }
}

// ============================================
// Known working Hugging Face datasets
// ============================================
export const KNOWN_HF_DATASETS = [
  { name: 'dair-ai/emotion', label: 'Emotion Detection', description: 'Text emotions: sadness, joy, love, anger, fear, surprise' },
  { name: 'imdb', label: 'IMDB Reviews', description: 'Movie reviews: positive/negative sentiment' },
  { name: 'ag_news', label: 'AG News', description: 'News articles: World, Sports, Business, Sci/Tech' },
  { name: 'SetFit/bbc-news', label: 'BBC News', description: 'BBC news articles by category' },
  { name: 'tweet_eval', label: 'Tweet Eval', description: 'Twitter sentiment analysis' },
  { name: 'financial_phrasebank', label: 'Financial Sentiment', description: 'Financial news sentiment' },
  { name: 'amazon_polarity', label: 'Amazon Reviews', description: 'Amazon product reviews' },
  { name: 'yelp_polarity', label: 'Yelp Reviews', description: 'Yelp business reviews' },
];

// ============================================
// Hugging Face Dataset Import
// ============================================
export async function fetchHuggingFaceDatasetRows(
  datasetName: string,
  config: string = 'default',
  split: string = 'train',
  offset: number = 0,
  limit: number = 100
): Promise<{ rows: any[]; columns: string[]; total: number }> {
  // Try the Hugging Face datasets-server API
  const url = `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(datasetName)}&config=${config}&split=${split}&offset=${offset}&limit=${limit}`;

  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.error || response.statusText;
      
      // Handle specific errors
      if (errorMsg.includes('renamed')) {
        throw new Error(`Dataset "${datasetName}" has been renamed or moved. Try one of the suggested datasets below.`);
      }
      if (response.status === 404) {
        throw new Error(`Dataset "${datasetName}" not found. Please check the name or try a suggested dataset.`);
      }
      if (response.status === 503) {
        throw new Error('Hugging Face API is temporarily unavailable. Please try again later.');
      }
      throw new Error(`API Error (${response.status}): ${errorMsg}`);
    }

    const data = await response.json();
    
    if (!data.features || !Array.isArray(data.features)) {
      throw new Error('Invalid response format from Hugging Face API');
    }

    const columns = data.features.map((f: any) => f.name || f);
    const rows = (data.rows || []).map((r: any) => r.row || r);
    const total = data.num_rows_total || rows.length;

    if (rows.length === 0) {
      throw new Error('No data found in this dataset split');
    }

    return { rows, columns, total };
  } catch (err: any) {
    if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
      throw new Error('Network error: Unable to reach Hugging Face. This may be due to CORS restrictions or network issues. Try using the Bulk Import option instead.');
    }
    throw err;
  }
}

// ============================================
// CSV/JSON Parser
// ============================================
export function parseCSV(text: string): { headers: string[]; rows: any[] } {
  const lines = text.trim().split('\n');
  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const rows = lines.slice(1).map((line) => {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const char of line) {
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());

    const row: any = {};
    headers.forEach((h, i) => {
      row[h] = values[i] || '';
    });
    return row;
  });

  return { headers, rows };
}

export function parseJSON(text: string): any[] {
  const data = JSON.parse(text);
  if (Array.isArray(data)) return data;
  if (data.rows && Array.isArray(data.rows)) return data.rows;
  if (data.data && Array.isArray(data.data)) return data.data;
  return [data];
}
