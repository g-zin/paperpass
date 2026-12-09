import {
  PaperDocument,
  Pass1Data,
  Pass2Data,
  Pass3Data,
  TriageResult,
  LibraryEntry,
} from './types';

/**
 * Built-in Zero-Key Demo Mode:
 * Exact worked example from Appendix A of Keshav & Ganjali (2026) —
 * Vaswani et al. (2017), "Attention Is All You Need".
 */
export const DEMO_PAPER: PaperDocument = {
  id: 'vaswani-2017-attention',
  title: 'Attention Is All You Need',
  authors:
    'Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Łukasz Kaiser, Illia Polosukhin',
  year: 2017,
  venue: 'NeurIPS 2017 (Advances in Neural Information Processing Systems 30)',
  sourceUrl: 'https://arxiv.org/abs/1706.03762',
  abstract:
    'The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.',
  rawText: `Abstract
The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train. Our model achieves 28.4 BLEU on the WMT 2014 English-to-German translation task, improving over the existing best results, including ensembles, by over 2 BLEU.

Section 1: Introduction
Recurrent models typically factor computation along the symbol positions of the input and output sequences. This inherently sequential nature precludes parallelization within training examples, which becomes critical at longer sequence lengths, as memory constraints limit batching across examples. The Transformer relies entirely on an attention mechanism to draw global dependencies between input and output.

Section 3.2.1: Scaled Dot-Product Attention
We compute the dot products of the query with all keys, divide each by sqrt(d_k), and apply a softmax function to obtain the weights on the values. Footnote 4: To illustrate why the dot products get large, assume that the components of q and k are independent random variables with mean 0 and variance 1. Then their dot product has mean 0 and variance d_k. We suspect that for large values of d_k, the dot products grow large in magnitude, pushing the softmax function into regions where it has extremely small gradients. Dot-product attention is much faster and more space-efficient in practice, since it can be implemented using highly optimized matrix multiplication code.

Section 3.5: Positional Encoding
Since our model contains no recurrence and no convolution, in order for the model to make use of the order of the sequence, we must inject some information about the relative or absolute position of the tokens in the sequence. We use sine and cosine functions of different frequencies. We also experimented with using learned positional embeddings instead, and found that the two versions produced nearly identical results (Table 3, row E).

Section 4: Why Self-Attention
A self-attention layer connects all positions with a constant number of sequentially executed operations, whereas a recurrent layer requires O(n) sequential operations. self-attention layers are faster than recurrent layers when the sequence length n is smaller than the representation dimensionality d, which is most often the case with sentence representations... To improve computational performance for tasks involving very long sequences, self-attention could be restricted to considering only a neighborhood of size r in the input sequence.

Section 6: Results
Our model achieves 28.4 BLEU on the WMT 2014 English-to-German translation task, improving over the existing best results, including ensembles, by over 2 BLEU. On WMT 2014 English-to-French, our model establishes a new single-model state-of-the-art BLEU score of 41.8 after training for 3.5 days on eight GPUs. We also evaluated the Transformer on English constituency parsing and achieved 92.7 F1 with semi-supervised training.`,
  sections: [
    {
      id: 'sec-1',
      label: 'Sec. 1',
      title: 'Introduction & Motivation',
      excerpt:
        'Recurrent models typically factor computation along the symbol positions of the input and output sequences. Aligning the positions to steps in computation time, they generate a sequence of hidden states h_t as a function of the previous hidden state h_{t-1} and the input for position t. This inherently sequential nature precludes parallelization within training examples, which becomes critical at longer sequence lengths, as memory constraints limit batching across examples. In this work we propose the Transformer, a model architecture eschewing recurrence and instead relying entirely on an attention mechanism to draw global dependencies between input and output.',
    },
    {
      id: 'sec-3-2-1',
      label: 'Sec. 3.2.1',
      title: 'Scaled Dot-Product Attention',
      excerpt:
        'We call our particular attention "Scaled Dot-Product Attention". The input consists of queries and keys of dimension d_k, and values of dimension d_v. We compute the dot products of the query with all keys, divide each by sqrt(d_k), and apply a softmax function to obtain the weights on the values. While additive attention and dot-product attention are similar in theoretical complexity, dot-product attention is much faster and more space-efficient in practice, since it can be implemented using highly optimized matrix multiplication code. Footnote 4: We suspect that for large values of d_k, the dot products grow large in magnitude, pushing the softmax function into regions where it has extremely small gradients. To counteract this effect, we scale the dot products by 1/sqrt(d_k).',
    },
    {
      id: 'sec-3-5',
      label: 'Sec. 3.5',
      title: 'Positional Encoding',
      excerpt:
        'Since our model contains no recurrence and no convolution, in order for the model to make use of the order of the sequence, we must inject some information about the relative or absolute position of the tokens in the sequence. To this end, we add "positional encodings" to the input embeddings at the bottoms of the encoder and decoder stacks. We use sine and cosine functions of different frequencies. We also experimented with using learned positional embeddings instead, and found that the two versions produced nearly identical results (see Table 3, row E).',
    },
    {
      id: 'sec-4',
      label: 'Sec. 4',
      title: 'Why Self-Attention (Table 1)',
      excerpt:
        'In this section we compare various aspects of self-attention layers to the recurrent and convolutional layers commonly used for mapping one variable-length sequence to another. A self-attention layer connects all positions with a constant number of sequentially executed operations, whereas a recurrent layer requires O(n) sequential operations. In terms of computational complexity, self-attention layers are faster than recurrent layers when the sequence length n is smaller than the representation dimensionality d, which is most often the case with sentence representations used by state-of-the-art models in machine translations. To improve computational performance for tasks involving very long sequences, self-attention could be restricted to considering only a neighborhood of size r in the input sequence.',
    },
    {
      id: 'sec-6',
      label: 'Sec. 6',
      title: 'Results (Translation & Parsing)',
      excerpt:
        'On the WMT 2014 English-to-German translation task, the big transformer model outperforms the previously reported best models (including ensembles) by more than 2.0 BLEU, establishing a new state-of-the-art BLEU score of 28.4. On the WMT 2014 English-to-French translation task, our big model achieves a BLEU score of 41.8, outperforming all of the previously published single models, at less than 1/4 the training cost of the previous state-of-the-art model. To evaluate if the Transformer can generalize to other tasks we performed experiments on English constituency parsing, achieving 92.7 F1 with semi-supervised training.',
    },
  ],
  isDemo: true,
};

export const DEMO_PASS1: Pass1Data = {
  background: [
    {
      id: 'bg-1',
      concept: 'Recurrent networks and LSTMs',
      definition: 'Sequence models that process tokens step-by-step using gated hidden states to mitigate vanishing gradients.',
      source: 'Hochreiter & Schmidhuber (1997) — Long Short-Term Memory',
      essential: true,
      status: 'known',
    },
    {
      id: 'bg-2',
      concept: 'Encoder-decoder models and attention for translation',
      definition: 'Architecture where a decoder dynamically soft-searches encoder states when generating each output token.',
      source: 'Bahdanau, Cho & Bengio (ICLR 2015) — Neural Machine Translation by Jointly Learning to Align and Translate',
      essential: true,
      status: 'lookup',
    },
    {
      id: 'bg-3',
      concept: 'BLEU, byte-pair encoding, label smoothing',
      definition: 'Translation quality metric (higher is better), subword tokenization, and target-distribution regularization.',
      source: 'Papineni et al. (2002) BLEU; Sennrich et al. (2016) BPE',
      essential: false,
      status: 'skip',
    },
  ],
  innerRing: [
    {
      id: 'in-1',
      title: 'Long Short-Term Memory (LSTM)',
      authors: 'Hochreiter & Schmidhuber',
      year: 1997,
      relation: 'Cited by Vaswani et al. as the dominant recurrent baseline that self-attention replaces.',
      ring: 'inner',
    },
  ],
  outerRingReferences: [
    {
      id: 'ref-1',
      title: 'Neural Machine Translation by Jointly Learning to Align and Translate',
      authors: 'Bahdanau, Cho & Bengio',
      year: 2015,
      relation: 'Introduced additive attention inside an RNN encoder-decoder; Transformer removes the RNN.',
      ring: 'reference',
    },
    {
      id: 'ref-2',
      title: 'Sequence to Sequence Learning with Neural Networks',
      authors: 'Sutskever, Vinyals & Le',
      year: 2014,
      relation: 'Foundational LSTM encoder-decoder baseline for machine translation.',
      ring: 'reference',
    },
    {
      id: 'ref-3',
      title: 'Convolutional Sequence to Sequence Learning (ConvS2S)',
      authors: 'Gehring et al.',
      year: 2017,
      relation: 'Dropped recurrence for CNN parallelism; Transformer cuts path length from O(n) to O(1).',
      ring: 'reference',
    },
    {
      id: 'ref-4',
      title: 'Deep Residual Learning for Image Recognition (ResNet)',
      authors: 'He et al.',
      year: 2016,
      relation: 'Residual skip connections adopted around every Transformer sub-layer.',
      ring: 'reference',
    },
  ],
  outerRingCitedBy: [
    {
      id: 'cit-1',
      title: 'BERT: Pre-training of Deep Bidirectional Transformers',
      authors: 'Devlin et al.',
      year: 2019,
      relation: 'Uses the Transformer encoder stack for masked language modeling across NLP.',
      ring: 'citing',
    },
    {
      id: 'cit-2',
      title: 'Improving Language Understanding by Generative Pre-Training (GPT)',
      authors: 'Radford et al.',
      year: 2018,
      relation: 'Uses the masked Transformer decoder stack for autoregressive pre-training.',
      ring: 'citing',
    },
    {
      id: 'cit-3',
      title: 'An Image is Worth 16x16 Words (Vision Transformer / ViT)',
      authors: 'Dosovitskiy et al.',
      year: 2021,
      relation: 'Applies Transformer directly to image patches, answering Sec. 7 future work.',
      ring: 'citing',
    },
    {
      id: 'cit-4',
      title: 'Longformer: The Long-Document Transformer',
      authors: 'Beltagy, Peters & Cohan',
      year: 2020,
      relation: 'Addresses quadratic O(n²) attention cost with local + global sparse attention.',
      ring: 'citing',
    },
  ],
  keyAuthors: ['Ashish Vaswani', 'Noam Shazeer', 'Jakob Uszkoreit', 'Dzmitry Bahdanau'],
  topVenues: ['NeurIPS', 'ICLR', 'ICML', 'ACL', 'NAACL'],
  highlights: [
    {
      id: 'hl-1',
      category: 'research_question',
      quote:
        'This inherently sequential nature precludes parallelization within training examples, which becomes critical at longer sequence lengths, as memory constraints limit batching across examples.',
      section: 'Sec. 1',
    },
    {
      id: 'hl-2',
      category: 'claim',
      quote:
        'Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.',
      section: 'Abstract',
    },
    {
      id: 'hl-3',
      category: 'evidence',
      quote:
        'Our model achieves 28.4 BLEU on the WMT 2014 English-to-German translation task, improving over the existing best results, including ensembles, by over 2 BLEU.',
      section: 'Abstract; Sec. 6.1, Table 2',
    },
    {
      id: 'hl-4',
      category: 'assumption',
      quote:
        'self-attention layers are faster than recurrent layers when the sequence length n is smaller than the representation dimensionality d, which is most often the case with sentence representations...',
      section: 'Sec. 4',
    },
  ],
  fiveCs: {
    category: 'New network architecture, with an empirical evaluation.',
    context:
      'Neural machine translation; replaces recurrence and convolution in encoder-decoder models (cf. Bahdanau 2015, Gehring 2017).',
    correctness:
      'Two translation benchmarks and one parsing task. The title claims more than is tested. Assumes short sequences n < d (Sec. 4).',
    contributions:
      'The Transformer; multi-head scaled dot-product attention; state-of-the-art BLEU at a fraction of the training cost.',
    clarity:
      'Clear but dense. The whole model is in one figure; key details are spread over Sec. 3 and Sec. 5.',
  },
  decision: 'continue',
  readingPlan: {
    questions: [
      'Without recurrence, how does the model know word order?',
      'What exactly does Table 1 compare, and why does path length matter?',
    ],
    lookups: ['Attention in encoder-decoder models (Bahdanau et al., 2015)'],
  },
};

export const DEMO_PASS2_CONNECTIONS: Pass2Data['connections'] = [
  {
    id: 'conn-1',
    paperTitle: 'Bahdanau et al. (2015) — Attention for Translation',
    relation: 'extends',
    otherPaperQuote:
      '"to automatically (soft-)search for parts of a source sentence that are relevant to predicting a target word" (Abstract)',
    currentPaperQuote:
      '"relies entirely on an attention mechanism to draw global dependencies between input and output" (Sec. 1)',
    explanation:
      'Bahdanau et al. add attention to a recurrent network; Vaswani et al. remove the recurrent network and keep only attention.',
  },
  {
    id: 'conn-2',
    paperTitle: 'Gehring et al. (2017) — Convolutional seq2seq (ConvS2S)',
    relation: 'agrees_and_extends',
    otherPaperQuote:
      '"an architecture based entirely on convolutional neural networks" (Abstract)',
    currentPaperQuote:
      'operations needed to relate two positions grow "linearly for ConvS2S", whereas "in the Transformer this is reduced to a constant number of operations" (Sec. 2)',
    explanation:
      'Both drop recurrence so training runs in parallel, but Transformer reduces maximum path length between distant positions from O(n) to O(1).',
  },
];

export const DEMO_PASS2_SECTION_QA: Record<
  string,
  { question: string; expectedKeywords: string[]; feedbackRight: string; feedbackPartial: string; quote: string; location: string }
> = {
  'sec-1': {
    question: 'What core bottleneck in recurrent sequence models does Sec. 1 identify, and why does it hurt long sequences?',
    expectedKeywords: ['sequential', 'parallel', 'memory', 'batch'],
    feedbackRight:
      'Spot on — you caught both sequential computation blocking within-example parallelization and memory limits restricting batching at longer lengths.',
    feedbackPartial:
      'Partly right. You noted sequential processing, but missed the memory constraint: it limits batching across examples as sequence lengths grow.',
    quote:
      'This inherently sequential nature precludes parallelization within training examples, which becomes critical at longer sequence lengths, as memory constraints limit batching across examples.',
    location: 'Sec. 1, quoted',
  },
  'sec-3-2-1': {
    question: 'Why are the dot products divided by √d_k in scaled dot-product attention?',
    expectedKeywords: ['softmax', 'gradient', 'large', 'variance'],
    feedbackRight:
      'Great catch! Large dot products push softmax into saturation regions with tiny gradients, which slows down training — and notice the authors state this as "we suspect" with a variance argument in footnote 4.',
    feedbackPartial:
      'Partly. The paper says that for large d_k the dot products grow large, which pushes the softmax into regions where it has extremely small gradients. You missed the reason the size matters: training slows down (and it rests on a footnote variance argument, not an ablation).',
    quote:
      'We suspect that for large values of d_k, the dot products grow large in magnitude, pushing the softmax function into regions where it has extremely small gradients.',
    location: 'Sec. 3.2.1 & Footnote 4, quoted',
  },
  'sec-3-5': {
    question: 'Without recurrence or convolution, how does the model know word order, and did learned encodings work differently?',
    expectedKeywords: ['sinusoid', 'sine', 'cosine', 'position', 'learned', 'identical'],
    feedbackRight:
      'Exactly right — fixed sinusoidal positional encodings are added to the input embeddings, and Table 3 row E shows learned positional embeddings perform nearly identically.',
    feedbackPartial:
      'Close! Fixed sinusoidal positional encodings are added to the input embeddings, and the paper reports learned positional embeddings produced nearly identical results.',
    quote:
      'We use sine and cosine functions of different frequencies. We also experimented with using learned positional embeddings instead, and found that the two versions produced nearly identical results.',
    location: 'Sec. 3.5; Table 3, row E, quoted',
  },
  'sec-4': {
    question: 'In Table 1, what is the computational trade-off of self-attention compared to a recurrent layer, and under what assumption does self-attention win?',
    expectedKeywords: ['n', 'd', 'quadratic', 'constant', 'o(1)', 'path'],
    feedbackRight:
      'Nailed it! Self-attention gives O(1) sequential operations and O(1) path length, but costs O(n²·d) per layer vs O(n·d²) for RNNs — so it wins when sequence length n < representation dimension d.',
    feedbackPartial:
      'Partly right. Self-attention connects all positions in O(1) sequential steps, but its per-layer complexity is O(n²·d) vs O(n·d²) for recurrence — assuming n < d.',
    quote:
      'A self-attention layer connects all positions with a constant number of sequentially executed operations, whereas a recurrent layer requires O(n) sequential operations. Self-attention layers are faster than recurrent layers when the sequence length n is smaller than the representation dimensionality d.',
    location: 'Sec. 4, Table 1, quoted',
  },
  'sec-6': {
    question: 'Does the experimental evidence in Sec. 6 support the broad claim in the title "Attention Is All You Need"?',
    expectedKeywords: ['translation', 'parsing', 'two', 'limited', 'benchmark'],
    feedbackRight:
      'Sharp critical eye! The experiments only evaluate two WMT 2014 machine translation tasks and English constituency parsing — far narrower than every sequence task.',
    feedbackPartial:
      'Notice the scope gap: the paper only tests two machine translation benchmarks (WMT 2014 En-De and En-Fr) and English constituency parsing, not general sequence modeling.',
    quote:
      'Our model achieves 28.4 BLEU on the WMT 2014 English-to-German translation task... We also evaluated the Transformer on English constituency parsing.',
    location: 'Sec. 6.1 & Sec. 6.3, quoted',
  },
};

export const DEMO_PASS3: Pass3Data = {
  rebuildNotes:
    'Start from goal: let every position attend to every other in one step via Q, K, V projections. Scale dot products by 1/sqrt(d_k). Add learned positional encodings to embeddings so token order is preserved. Stack multi-head attention + feed-forward sublayers with residual connections.',
  hintHistory: [
    {
      id: 'hint-1',
      question: "I'm trying to show that the dot product of a query and a key grows with d_k. Give me a hint, not the answer.",
      hint: 'Assume the components of the query and the key are independent, with mean 0 and variance 1. What is the variance of one product of components? Of a sum of d_k of them?',
    },
  ],
  rebuildDiff: {
    leftOut: [
      'Self-attention in the decoder is masked, so a position cannot attend to future positions (Sec. 3.2.3).',
    ],
    added: [
      'You assumed the positional encodings are learned. The paper uses fixed sinusoids, and reports that learned ones work about as well (Table 3, row E).',
    ],
    notChallenged: [
      'That results on sentence-length inputs carry over to long sequences, where self-attention cost grows quadratically as O(n²) (Sec. 4).',
    ],
  },
  nuggets: [
    {
      id: 'nug-1',
      title: 'Self-attention connects any two positions in one step',
      quote:
        'a self-attention layer connects all positions with a constant number of sequentially executed operations, whereas a recurrent layer requires O(n) sequential operations.',
      sourceRef: '[[Vaswani 2017 - Attention Is All You Need]] Sec. 4, Table 1',
      synthesis: 'The price is O(n²·d) work per layer, against O(n·d²) for a recurrent layer.',
      status: 'kept',
    },
    {
      id: 'nug-2',
      title: 'Scale dot products by 1/√d_k to keep softmax gradients alive',
      quote:
        'for large values of d_k, the dot products grow large in magnitude, pushing the softmax function into regions where it has extremely small gradients.',
      sourceRef: '[[Vaswani 2017 - Attention Is All You Need]] Sec. 3.2.1, Footnote 4',
      synthesis: 'Justified as a suspicion via a variance argument, not proved or directly ablated.',
      status: 'kept',
    },
    {
      id: 'nug-3',
      title: 'Attention is order-blind; position must be added',
      quote:
        'Since our model contains no recurrence and no convolution, in order for the model to make use of the order of the sequence, we must inject some information about the relative or absolute position.',
      sourceRef: '[[Vaswani 2017 - Attention Is All You Need]] Sec. 3.5',
      synthesis: 'Sinusoidal and learned positional embeddings perform nearly identically (Table 3, row E).',
      status: 'kept',
    },
    {
      id: 'nug-4',
      title: 'Decoder self-attention is masked so a position cannot see the future',
      quote:
        'We need to prevent leftward information flow in the decoder to preserve the auto-regressive property.',
      sourceRef: '[[Vaswani 2017 - Attention Is All You Need]] Sec. 3.2.3',
      synthesis: 'Caught during Pass 3 rebuild diff — essential for causal generation.',
      status: 'proposed',
    },
  ],
  links: [
    {
      id: 'lnk-1',
      nuggetId: 'nug-1',
      nuggetTitle: 'Self-attention connects any two positions in one step',
      targetTitle: '[[Hochreiter 1997 - LSTM]]',
      targetType: 'library',
      relation: 'extends',
      explanation: 'LSTM shortens effective path through time with gated memory; self-attention removes the sequential path altogether.',
      quoteBothSides: 'LSTM uses constant error carousels across O(n) steps; Transformer uses "a constant number of sequentially executed operations" (Sec. 4).',
      status: 'accepted',
    },
    {
      id: 'lnk-2',
      nuggetId: 'nug-1',
      nuggetTitle: 'Self-attention connects any two positions in one step',
      targetTitle: '[[My project: models of network traces]]',
      targetType: 'project',
      relation: 'fits',
      explanation: "The project's recurrent encoder struggles with dependencies between distant packets (note: traces are much longer than sentences).",
      quoteBothSides: 'Project note: packet correlations span 5k+ events; Vaswani Sec. 4 assumes n < d for sentence-length inputs.',
      status: 'accepted',
    },
    {
      id: 'lnk-3',
      nuggetId: 'nug-3',
      nuggetTitle: 'Attention is order-blind; position must be added',
      targetTitle: '[[Gehring 2017 - Convolutional seq2seq]]',
      targetType: 'library',
      relation: 'agrees',
      explanation: 'Both non-recurrent models add position embeddings to the input.',
      quoteBothSides: 'ConvS2S adds absolute position embeddings; Vaswani Sec. 3.5 injects positional encodings into input embeddings.',
      status: 'pending',
    },
  ],
  openProblems: [
    {
      id: 'op-1',
      problem: 'Cost grows with the square of the sequence length — how far can self-attention scale?',
      whyItMatters: 'Blocks long-document, audio, video, and network-trace tasks where n >> d.',
      sourceNugget: 'Self-attention connects any two positions in one step (Sec. 4 unchallenged assumption)',
      kept: true,
    },
    {
      id: 'op-2',
      problem: 'How much of the gain comes from short O(1) paths vs. faster parallel training?',
      whyItMatters: 'Table 1 argues for short paths theoretically, but experiments only measure end BLEU.',
      sourceNugget: 'Self-attention connects any two positions in one step + Pass 2 ConvS2S comparison',
      kept: true,
    },
    {
      id: 'op-3',
      problem: 'Does pure self-attention work beyond 1D text (images, audio, video)?',
      whyItMatters: 'Positional structure in 2D/3D modalities differs fundamentally from 1D token sequences (Sec. 7).',
      sourceNugget: 'Attention is order-blind; position must be added',
      kept: true,
    },
    {
      id: 'op-4',
      problem: 'Does large dot-product variance actually slow training in practice, or is 1/√d_k helping for another reason?',
      whyItMatters: 'The paper only "suspects" softmax saturation without an empirical ablation.',
      sourceNugget: 'Scale dot products by 1/√d_k to keep softmax gradients alive',
      kept: true,
    },
  ],
  handoutMarkdown: `# Reading-Group Handout: Vaswani et al. (2017) — Attention Is All You Need

**Source:** [arXiv:1706.03762](https://arxiv.org/abs/1706.03762) · NeurIPS 2017  
**Prepared via:** PaperPass (Keshav & Ganjali 2026 Three-Pass Method)

## Main Thrust (Verified Summary)
- Replaces recurrence and convolution entirely with multi-head scaled dot-product attention so every token sees every other token in $O(1)$ sequential steps [Sec. 3, Sec. 4].
- Enables parallel training across sequence positions, achieving 28.4 BLEU (WMT14 En-De) and 41.8 BLEU (WMT14 En-Fr) at a fraction of prior compute [Sec. 5, Sec. 6.1].
- Evaluated on two translation benchmarks and English constituency parsing—not all sequence tasks [Sec. 6.1, Sec. 6.3].

## Core Nuggets
1. **Self-attention connects any two positions in one step** — $O(1)$ sequential ops at $O(n^2 d)$ per-layer cost [Sec. 4, Table 1].
2. **Scale dot products by $1/\\sqrt{d_k}$** — prevents softmax gradient vanishing (stated as a variance suspicion) [Sec. 3.2.1, Footnote 4].
3. **Attention is order-blind** — sinusoidal and learned positional encodings perform nearly identically [Sec. 3.5, Table 3 row E].

## Reading-Group Discussion Questions (1 per Open Problem)
1. **Scaling past $O(n^2)$:** When sequence length $n \\gg d$ (e.g., long documents or traces), what sparse or linear approximations preserve $O(1)$ global context? *(From Sec. 4)*
2. **Paths vs. Compute:** How could we cleanly ablate whether BLEU gains stem from shorter dependency paths or simply from training more tokens per GPU-hour? *(From Table 1 & Sec. 6)*
3. **Beyond Text:** How should positional encodings change when moving from 1D token streams to 2D images or irregular graphs? *(From Sec. 3.5, Sec. 7)*
4. **Testing the Variance Suspicion:** What happens to gradient norms if we remove $1/\\sqrt{d_k}$ scaling while adjusting initialization or LayerNorm placement? *(From Sec. 3.2.1, Footnote 4)*`,
};

export const DEMO_TRIAGE: TriageResult = {
  ranked: [
    {
      title: 'PaperTrail: A Claim-Evidence Interface for Grounding Provenance in LLM-Based Scholarly Q&A (CHI 2026)',
      score: 97,
      reason: 'Directly studies claim-to-evidence verification in AI paper reading—core to AI Complementarity.',
    },
    {
      title: 'LLM-Based In-Situ Thought Exchanges for Critical Paper Reading (IUI 2026)',
      score: 94,
      reason: 'Evaluates section-level Socratic AI questioning with 46 junior researchers—validates Pass 2 dialogue.',
    },
    {
      title: 'The Semantic Reader Project: Augmenting Scholarly Documents (CACM 2024)',
      score: 89,
      reason: 'Maps five AI reading opportunities (discovery, efficiency, comprehension, synthesis, accessibility).',
    },
    {
      title: 'The Impact of Generative AI on Critical Thinking (CHI 2025)',
      score: 86,
      reason: 'Shows higher confidence in AI correlates with lower critical thinking, motivating mandatory checking.',
    },
  ],
  outliers: [
    {
      title: 'FlashAttention-3: Fast and Accurate Attention with Asynchrony and Low-Precision',
      reason: 'High-impact systems/hardware outlier outside HCI reading tools—guards against echo chamber.',
    },
    {
      title: 'Mechanistic Interpretability of Induction Heads in In-Context Learning',
      reason: 'Well-cited interpretability work offering a fresh lens on how attention heads store context.',
    },
    {
      title: 'AlphaFold 3: Accurate Structure Prediction of Biomolecular Interactions',
      reason: 'Cross-disciplinary diffusion/transformer breakthrough far from NLP/HCI reading workflows.',
    },
    {
      title: 'Formalizing Mathematics in Lean 4 with Neural Premise Selection',
      reason: 'Verifiable machine-checked proofs—interesting contrast to Keshav’s note on uncheckable AI proofs.',
    },
    {
      title: 'E-Ink Color Gamut Optimization for Gallery 3 Electrophoretic Displays',
      reason: 'Hardware/display outlier relevant to color-coded academic reading on reMarkable Paper Pro.',
    },
  ],
};

export const INITIAL_LIBRARY: LibraryEntry[] = [
  {
    id: 'hochreiter-1997-lstm',
    title: 'Long Short-Term Memory',
    authors: 'Sepp Hochreiter & Jürgen Schmidhuber',
    year: 1997,
    decision: 'continue',
    nuggetsCount: 3,
    savedAt: '2026-10-12',
    fiveCsSummary: 'Foundational gated recurrent architecture solving vanishing gradients across sequential steps.',
  },
  {
    id: 'keshav-2007-how-to-read',
    title: 'How to Read a Paper',
    authors: 'S. Keshav',
    year: 2007,
    decision: 'continue',
    nuggetsCount: 4,
    savedAt: '2026-10-20',
    fiveCsSummary: 'Classic non-linear three-pass method (Five Cs, careful reading, virtual re-implementation).',
  },
];
