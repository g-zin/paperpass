import {
  PaperDocument,
  PaperStoryBrief,
  Pass1Data,
  Pass2Data,
  Pass3Data,
  TriageResult,
  LibraryEntry,
} from './types';

/**
 * Built-in Zero-Key Demo Paper:
 * Zhili Zeng et al. (IEEE Software 2024),
 * "How Trustworthy is Your CI Accelerator? A Comparison of the Trustworthiness of CI Acceleration Products"
 * https://rebels.cs.uwaterloo.ca/papers/ieeesw2024_zeng.pdf
 */
export const DEMO_PAPER: PaperDocument = {
  id: 'zeng-2024-ci-accelerator',
  title: 'How Trustworthy is Your CI Accelerator? A Comparison of the Trustworthiness of CI Acceleration Products',
  authors: 'Zhili Zeng, Tao Xiao, Maxime Lamothe, Hideaki Hata, Shane McIntosh',
  year: 2024,
  venue: 'IEEE Software 2024 (University of Waterloo, NAIST, Polytechnique Montréal, Shinshu University)',
  sourceUrl: 'https://rebels.cs.uwaterloo.ca/papers/ieeesw2024_zeng.pdf',
  abstract:
    'The practice of Continuous Integration (CI) allows developers to quickly integrate and verify projects modifications. Thus, CI acceleration products are a boon to developers seeking rapid feedback. However, if outcomes vary between accelerated and non-accelerated settings, the trustworthiness of the acceleration is called into question. In this paper, we study the trustworthiness of two CI acceleration products, one based on program analysis (PA) and the other on machine learning (ML). We re-execute 50 failing builds from ten open-source projects in non-accelerated (baseline), PA-accelerated, and ML-accelerated settings. We find that when applied to known failing builds, PA-accelerated builds more often (43.83 percentage point difference across ten projects) align with the non-accelerated build results. We conclude that while there is still room for improvement for both CI acceleration products, the selected PA-product currently provides a more trustworthy signal of build outcomes than the ML-product.',
  rawText: `Abstract
The practice of Continuous Integration (CI) allows developers to quickly integrate and verify projects modifications. However, if outcomes vary between accelerated and non-accelerated settings, the trustworthiness of the acceleration is called into question. In this paper, we study the trustworthiness of two CI acceleration products, one based on program analysis (PA) and the other on machine learning (ML). We re-execute 50 failing builds from ten open-source projects in non-accelerated (baseline), PA-accelerated, and ML-accelerated settings. We find that when applied to known failing builds, PA-accelerated builds more often (43.83 percentage point difference across ten projects) align with the non-accelerated build results. We conclude that while there is still room for improvement for both CI acceleration products, the selected PA-product currently provides a more trustworthy signal of build outcomes than the ML-product.

Section I: Introduction
Invariably, CI acceleration achieves speed-up by omitting steps (or jobs) during the CI process by either determining that (a) artifacts can be shared between CI jobs; or (b) the outcome and output of the step is unlikely to change based on the modified code. Program Analysis (PA) acceleration products rely on rule-based analysis conducted before the build process to determine safe ways to accelerate subsequent builds. CI acceleration products based on Machine Learning (ML) rely on historical tendencies to determine when steps can be safely skipped. Even if a product performs well in the trade-off between time costs and benefits, if it mislabels change sets (e.g., a faulty build passes), then it may result in more work for developers. Previous research has shown that the CI outcomes of CI acceleration are consistent. However, builds can have failing outcomes for multiple reasons, and these may not be consistent when using CI acceleration. This can allow some bugs to slip through CI when acceleration is in use. The PA and ML based techniques provide an average acceleration of 80.98% and 75.96% in our studied projects, respectively. This results in a total of 100,000 builds. RQ: How does the trustworthiness of CI acceleration products compare?

Section II-A: Data Filtering
To mitigate the influence of different programming languages on our experimental results, we select projects that use a single programming language. We focus on Python because it is the only language that is supported by both of our selected acceleration products. After applying our first filter, 549,098 projects survive. We select the pytest framework because previous research demonstrated that it has a more stable performance profile than other testing frameworks. After applying our second filter, 29,849 projects survive. The lack of variegation with respect to community, programming language and test framework might be considered an external threat to the validity of this study.

Section II-B: Project Ranking
Repositories with a large number of commits and files contain more code changes, and are more likely to offer an adequate volume of data for validation. We expect the time consumed by the build of a studied project to be large enough to perform a meaningful analysis of trustworthiness. To obtain a diverse set of projects from which reliable conclusions can be drawn, we exclude projects from previously sampled domains, selecting the next highest-ranked project from another domain as a replacement. Finally, we obtain 10 studied projects, from different domains, shown in Table I.

Section II-C: Data Extraction
We separately select 50 consecutive commits that pass the build and 50 non-consecutive commits that fail for each studied project by walking the commit history in reverse chronological order. The number of studied changesets is an internal threat to validity. We manually label each of the selected commits according to CI outcomes (e.g., pass or fail). We conduct this manual labelling because of the inconsistency in CI checks for different commits. We choose to exclude any of these inconsistent commits from our trustworthiness assessment.

Section II-D: Data Analysis
For the PA-product, the dependency graph's construction is completed during the execution of the cold build, i.e., the initial, complete build in which no steps are skipped. During a warm build, the product uses the graph generated during the cold build to locate changed lines of code and their dependencies. For the ML-product, the complete training set we applied comes from the 50 passing-build commits we selected in DE1, since the training of ML-model requires complete build data. We judge the trustworthiness of accelerated builds by comparing the test outputs of the two acceleration products against the original build.

Section III: Study Results (Observation 1 — PA vs. ML Alignment)
To compare the two products, we use Equation (1), trustworthiness = EF_A / EF_U, where EF_A represents the sum of predicted and observed errors and failures for accelerated builds and EF_U represents the sum of errors and failures for non-accelerated builds. Since the studied acceleration products results in fewer tests run by the build, the resulting acceleration cannot identify more errors and failures than the non-accelerated build. Observation 1: The PA-product more often aligns with non-accelerated build results. As shown in Table I, a PA accelerated build can fully align with non-accelerated build results for up to 76% of builds (i.e., the number of errors and failures for the accelerated product are equal to the number of errors and failures in the non-accelerated build). We also observe that this alignment fluctuates between 40% and 76% for the PA-product. We believe that this fluctuation is caused by greedy test skipping. The PA-product outperforms the ML-product in terms of overall trustworthiness for all of our studied projects.

Section III: Study Results (Observations 2 & 3 — Project Dependence & ML Parameters)
Observation 2: The trustworthiness of both acceleration products is project dependent. According to the result of the Scott-Knott Effect Size Difference test, the trustworthiness of ten projects can be summarized in six different ranks, which confirms the trustworthiness is project dependent from a statistical perspective. Observation 3: The ML-product does not present any optimal parameter setting for trustworthiness. When accelerating the build of Requests project, the parameter setting with the highest trustworthiness (i.e., 81% confidence) is only the best setting 25% of the time. The parameter setting with the highest incidence of trustworthiness is the 67% target setting in the scikit-learn project, and even in that case, the setting was only the best 50% of the time. Overall, the highest trustworthiness occurs in the range of 14 to 18 commits out of 50. This indicates that there are no ideal target and confidence settings in ML-accelerated builds.

Section IV: Conclusion
To evaluate the practical implications of CI acceleration technology, we conduct an empirical study of 100,000 builds that span 10 projects to compare the trustworthiness of two kinds of commercial-grade CI acceleration techniques. Our study suggests that the PA approach exhibits higher practical value compared to ML for CI acceleration. Developers often prioritize a correct build over a fast one. CI acceleration solutions should align with user preferences to ensure broader acceptance and satisfaction within development teams.`,
  sections: [
    {
      id: 'sec-abstract',
      label: 'Abstract',
      title: 'Abstract',
      excerpt:
        'The practice of Continuous Integration (CI) allows developers to quickly integrate and verify projects modifications. Thus, CI acceleration products are a boon to developers seeking rapid feedback. However, if outcomes vary between accelerated and non-accelerated settings, the trustworthiness of the acceleration is called into question. We study two CI acceleration products, one based on program analysis (PA) and the other on machine learning (ML), re-executing 50 failing builds from ten open-source projects. PA-accelerated builds more often (43.83 percentage point difference across ten projects) align with non-accelerated build results.',
    },
    {
      id: 'sec-1',
      label: 'Sec. I',
      title: 'Introduction',
      excerpt:
        'CI acceleration achieves speed-up by omitting steps during the CI process. Program Analysis (PA, YourBase) builds dependency graphs before execution to skip irrelevant tests, while Machine Learning (ML, Launchable) uses historical commit/test data to recommend test subsets. Mislabeling a failing commit as passing lets bugs slip through CI. Replaying 50 failing commits across 10 active open-source projects produces 100,000 builds (average acceleration: 80.98% for PA and 75.96% for ML) to answer: How does the trustworthiness of CI acceleration products compare?',
    },
    {
      id: 'sec-2-a',
      label: 'Sec. II-A',
      title: 'Study Design: Data Filtering',
      excerpt:
        'From Google BigQuery (2.9M GitHub repos), we apply two filters: DF1 selects predominantly Python projects (the only language supported by both PA and ML products), leaving 549,098 projects. DF2 selects projects using pytest (chosen for its more stable performance profile), leaving 29,849 projects. Relying on a single language and test framework is noted as an external threat to validity.',
    },
    {
      id: 'sec-2-b',
      label: 'Sec. II-B',
      title: 'Study Design: Project Ranking',
      excerpt:
        'Because running experiments on thousands of projects is untenable, we compute relevance measures (PR1: # commits, # files, # test cases), sum ranks (PR2), and select 10 diversified projects across distinct domains (DF3) while excluding extreme outliers (<10 tests with >20,000 files): requests, airflow, ansible, asciinema, numpy, bokeh, dask, scikit-learn, cloud-custodian, and spaCy.',
    },
    {
      id: 'sec-2-c',
      label: 'Sec. II-C',
      title: 'Study Design: Data Extraction',
      excerpt:
        'For each of the 10 projects, we extract 50 consecutive passing commits and 50 non-consecutive failing commits in reverse chronological order (DE1). Because GitHub CI checks can disagree with local builds (e.g., cloud-custodian f3719bf failed in CI but passed locally; spaCy 657af5f had flake8 plugin incompatibility), we manually verify and label commits (DE2) and exclude inconsistent ones.',
    },
    {
      id: 'sec-2-d',
      label: 'Sec. II-D',
      title: 'Study Design: Data Analysis',
      excerpt:
        'PA constructs its dependency graph during an initial cold build and traverses it during warm builds to skip unaffected tests. ML trains on the 50 passing commits (test names, durations, changed files, authors) and recommends subsets across 198 parameter settings (1–99% target and 1–99% confidence). Outcomes are validated by comparing pytest error/failure summaries against the original non-accelerated build.',
    },
    {
      id: 'sec-3-obs1',
      label: 'Sec. III (Obs. 1)',
      title: 'Results: PA vs. ML Alignment',
      excerpt:
        'Trustworthiness is defined in Equation (1) as EF_A / EF_U (accelerated true-positive errors & failures divided by non-accelerated errors & failures; bounded by 1). Observation 1: PA outperforms ML on all 10 projects, achieving full alignment on 40%–76% of failing builds (e.g., 76% cloud-custodian, 72% requests, 40% numpy), whereas ML full alignment ranges from 0.03% (airflow) to 36.02% (scikit-learn)—a 43.83 percentage point average gap.',
    },
    {
      id: 'sec-3-obs23',
      label: 'Sec. III (Obs. 2–3)',
      title: 'Results: Project Dependence & ML Settings',
      excerpt:
        'Observation 2: Trustworthiness is statistically project-dependent (Scott-Knott ESD splits the 10 projects into 6 ranks). In projects with few original failures (NumPy <=2, asciinema <=3), skipping even a couple of tests drops trustworthiness to 0%. Observation 3: Across 198 ML settings (1–99% confidence/target), no single setting is optimal—the best setting in Requests (81% confidence) is top-ranked only 25% of the time, and scikit-learn’s best (67% target) only 50% of the time (14–18/50 commits across projects).',
    },
    {
      id: 'sec-4',
      label: 'Sec. IV',
      title: 'Conclusion & Takeaways',
      excerpt:
        'Across 100,000 builds in 10 projects, PA-based CI acceleration provides higher practical reliability than ML-based acceleration, though neither is perfect. Four takeaways for practitioners: (1) balance speed against trustworthiness, (2) PA currently offers higher practical value, (3) both approaches have room for improvement, and (4) developers generally prefer a correct build over a fast one (Adams 2009).',
    },
  ],
  isDemo: true,
};

export const DEMO_PASS1: Pass1Data = {
  background: [
    {
      id: 'bg-1',
      concept: 'Continuous Integration (CI) & Test Acceleration',
      definition: 'Automated build-and-test pipelines sped up by caching environments, inferring dependencies, or skipping unaffected tests.',
      source: 'Jin & Servant (ICSE 2021) — Strategies to Improve Continuous Integration',
      essential: true,
      status: 'known',
    },
    {
      id: 'bg-2',
      concept: 'Program Analysis (PA) Dependency Graphs vs. ML Predictive Test Selection',
      definition: 'Rule-based static/dynamic call graphs (YourBase) vs. classifiers trained on historical commits & test failures (Launchable).',
      source: 'Bell et al. (ESEC/FSE 2015); Da Roza et al. (SANER 2022)',
      essential: true,
      status: 'lookup',
    },
    {
      id: 'bg-3',
      concept: 'Scott-Knott Effect Size Difference (ESD) Test',
      definition: 'Hierarchical clustering statistical test that groups treatments into non-overlapping ranks accounting for effect size.',
      source: 'Tantithamthavorn — github.com/klainfo/ScottKnottESD',
      essential: false,
      status: 'skip',
    },
    {
      id: 'bg-4',
      concept: 'pytest Framework & Flaky/Inconsistent CI Checks',
      definition: 'Python testing framework chosen for stable performance profiles; manual labeling removes CI-vs-local discrepancies.',
      source: 'Barbosa & Hora (SANER 2022); Zampetti et al. (EMSE 2020)',
      essential: false,
      status: 'known',
    },
  ],
  innerRing: [
    {
      id: 'in-1',
      title: 'Accelerating Continuous Integration by Caching Environments and Inferring Dependencies',
      authors: 'Gallaba, Ewart, Junqueira & McIntosh',
      year: 2021,
      relation: 'Prior study from the same lab showing CI acceleration outcomes are generally consistent; Zeng et al. challenge this specifically on failing builds.',
      ring: 'inner',
    },
  ],
  outerRingReferences: [
    {
      id: 'ref-1',
      title: 'What Helped, and What Did Not? An Evaluation of Strategies to Improve CI',
      authors: 'Jin & Servant',
      year: 2021,
      relation: 'Catalogues CI acceleration strategies (caching, skipping phases, test selection) that frame Sec. I.',
      ring: 'reference',
    },
    {
      id: 'ref-2',
      title: 'Efficient Dependency Detection for Safe Java Test Acceleration',
      authors: 'Bell, Kaiser, Melski & Dattatreya',
      year: 2015,
      relation: 'Foundational program-analysis dependency graph method for safe test skipping.',
      ring: 'reference',
    },
    {
      id: 'ref-3',
      title: 'ML Regression Techniques for Test Case Prioritization in CI',
      authors: 'Da Roza et al.',
      year: 2022,
      relation: 'Representative ML-based test minimization approach contrasted with PA.',
      ring: 'reference',
    },
    {
      id: 'ref-4',
      title: 'Co-Evolution of Source Code and the Build System',
      authors: 'Bram Adams',
      year: 2009,
      relation: 'Cited in Sec. IV showing developers prioritize a correct build over a fast one.',
      ring: 'reference',
    },
  ],
  outerRingCitedBy: [],
  keyAuthors: ['Shane McIntosh', 'Zhili Zeng', 'Hideaki Hata', 'Kelechi Gallaba', 'Bram Adams'],
  topVenues: ['IEEE Software', 'ICSE', 'IEEE TSE', 'SANER', 'EMSE'],
  highlights: [
    // --- RESEARCH QUESTIONS (4 verbatim) ---
    {
      id: 'hl-rq-1',
      category: 'research_question',
      quote: 'RQ: How does the trustworthiness of CI acceleration products compare?',
      section: 'Sec. I',
    },
    {
      id: 'hl-rq-2',
      category: 'research_question',
      quote: 'However, if outcomes vary between accelerated and non-accelerated settings, the trustworthiness of the acceleration is called into question.',
      section: 'Abstract',
    },
    {
      id: 'hl-rq-3',
      category: 'research_question',
      quote: 'However, builds can have failing outcomes for multiple reasons, and these may not be consistent when using CI acceleration. This can allow some bugs to slip through CI when acceleration is in use.',
      section: 'Sec. I',
    },
    {
      id: 'hl-rq-4',
      category: 'research_question',
      quote: 'Even if a product performs well in the trade-off between time costs and benefits, if it mislabels change sets (e.g., a faulty build passes), then it may result in more work for developers.',
      section: 'Sec. I',
    },

    // --- CLAIMS (4 verbatim) ---
    {
      id: 'hl-cl-1',
      category: 'claim',
      quote: 'We conclude that while there is still room for improvement for both CI acceleration products, the selected PA-product currently provides a more trustworthy signal of build outcomes than the ML-product.',
      section: 'Abstract',
    },
    {
      id: 'hl-cl-2',
      category: 'claim',
      quote: 'The PA-product outperforms the ML-product in terms of overall trustworthiness for all of our studied projects.',
      section: 'Sec. III (Obs. 1)',
    },
    {
      id: 'hl-cl-3',
      category: 'claim',
      quote: 'Observation 2: The trustworthiness of both acceleration products is project dependent.',
      section: 'Sec. III (Obs. 2)',
    },
    {
      id: 'hl-cl-4',
      category: 'claim',
      quote: 'Observation 3: The ML-product does not present any optimal parameter setting for trustworthiness.',
      section: 'Sec. III (Obs. 3)',
    },

    // --- EVIDENCE (4 verbatim) ---
    {
      id: 'hl-ev-1',
      category: 'evidence',
      quote: 'We find that when applied to known failing builds, PA-accelerated builds more often (43.83 percentage point difference across ten projects) align with the non-accelerated build results.',
      section: 'Abstract; Table I',
    },
    {
      id: 'hl-ev-2',
      category: 'evidence',
      quote: 'The PA and ML based techniques provide an average acceleration of 80.98% and 75.96% in our studied projects, respectively. This results in a total of 100,000 builds.',
      section: 'Sec. I',
    },
    {
      id: 'hl-ev-3',
      category: 'evidence',
      quote: 'As shown in Table I, a PA accelerated build can fully align with non-accelerated build results for up to 76% of builds (i.e., the number of errors and failures for the accelerated product are equal to the number of errors and failures in the non-accelerated build). We also observe that this alignment fluctuates between 40% and 76% for the PA-product.',
      section: 'Sec. III (Obs. 1), Table I',
    },
    {
      id: 'hl-ev-4',
      category: 'evidence',
      quote: 'According to the result of the Scott-Knott Effect Size Difference test, the trustworthiness of ten projects can be summarized in six different ranks, which confirms the trustworthiness is project dependent from a statistical perspective.',
      section: 'Sec. III (Obs. 2)',
    },

    // --- ASSUMPTIONS (4 verbatim) ---
    {
      id: 'hl-as-1',
      category: 'assumption',
      quote: 'We focus on Python because it is the only language that is supported by both of our selected acceleration products.',
      section: 'Sec. II-A',
    },
    {
      id: 'hl-as-2',
      category: 'assumption',
      quote: 'We select the pytest framework because previous research demonstrated that it has a more stable performance profile than other testing frameworks.',
      section: 'Sec. II-A',
    },
    {
      id: 'hl-as-3',
      category: 'assumption',
      quote: 'For the ML-product, the complete training set we applied comes from the 50 passing-build commits we selected in DE1, since the training of ML-model requires complete build data.',
      section: 'Sec. II-D',
    },
    {
      id: 'hl-as-4',
      category: 'assumption',
      quote: 'Since the studied acceleration products results in fewer tests run by the build, the resulting acceleration cannot identify more errors and failures than the non-accelerated build.',
      section: 'Sec. III',
    },
  ],
  fiveCs: {
    category: 'Empirical comparative study evaluating two commercial CI acceleration families (Program Analysis vs. Machine Learning).',
    context:
      'Continuous Integration test acceleration (builds on Jin & Servant 2021, Bell et al. 2015, and challenges Gallaba et al. 2021 specifically on failing builds).',
    correctness:
      'Strong 100,000-build replay across 10 diverse Python/pytest projects with manual CI-check verification, but limited to 1 PA tool (YourBase), 1 ML tool (Launchable), Python/pytest only, and ML trained on only 50 passing commits.',
    contributions:
      'Quantifies the trustworthiness gap (+43.83pp for PA over ML on failing builds), proves project-dependence via Scott-Knott ESD (6 ranks), and shows ML has no universally optimal target/confidence setting.',
    clarity:
      'Very clear IEEE Software structure with a crisp Figure 1 pipeline, Table I project breakdown, and three concise observations.',
  },
  decision: 'continue',
  readingPlan: {
    questions: [
      'Why does ML alignment collapse to 0.03%–0.84% on airflow, requests, ansible, and cloud-custodian?',
      'Was training the ML product on only 50 passing commits (and 0 initial failing commits) fair to ML?',
    ],
    lookups: ['Program Analysis dependency graphs vs. ML predictive test selection (Bell 2015; Da Roza 2022)'],
  },
};

export const DEMO_PASS2_CONNECTIONS: Pass2Data['connections'] = [
  {
    id: 'conn-1',
    paperTitle: 'Gallaba et al. (2021) — Accelerating CI by Caching & Inferring Dependencies',
    relation: 'contradicts',
    otherPaperQuote:
      'Prior work reported that "the CI outcomes of CI acceleration are consistent" across general builds (cited in Sec. I).',
    currentPaperQuote:
      '"builds can have failing outcomes for multiple reasons, and these may not be consistent when using CI acceleration" — PA fluctuates 40%–76% and ML drops as low as 0.03% (Sec. I, Table I).',
    explanation:
      'When isolating failing commits specifically, CI acceleration frequently misses failures that non-accelerated builds catch.',
  },
  {
    id: 'conn-2',
    paperTitle: 'Adams (2009) — Co-Evolution of Source Code and the Build System',
    relation: 'agrees',
    otherPaperQuote:
      'Developers in the Linux kernel context "prefer a correct build to a fast one" (cited in Sec. IV).',
    currentPaperQuote:
      '"CI acceleration does speed up build but may come at the cost of trustworthiness... Developers often prioritize a correct build over a fast one" (Sec. IV).',
    explanation:
      'Supports Zeng et al.’s practitioner takeaway that speed gains (76%–81%) are not enough if false passes erode developer trust.',
  },
];

export const DEMO_PASS2_SECTION_QA: Record<
  string,
  { question: string; expectedKeywords: string[]; feedbackRight: string; feedbackPartial: string; quote: string; location: string }
> = {
  'sec-abstract': {
    question: 'What is the main finding of this paper when comparing PA and ML CI acceleration on failing builds?',
    expectedKeywords: ['pa', '43.83', 'align', 'trustworthy', 'ml'],
    feedbackRight:
      'Spot on — PA-accelerated builds align with non-accelerated failing builds 43.83 percentage points more often than ML-accelerated builds across the 10 projects.',
    feedbackPartial:
      'Partly right. The key result is that PA aligns 43.83 percentage points more often than ML on known failing builds, though both still have room to improve.',
    quote:
      'We find that when applied to known failing builds, PA-accelerated builds more often (43.83 percentage point difference across ten projects) align with the non-accelerated build results.',
    location: 'Abstract, quoted',
  },
  'sec-1': {
    question: 'What is the fundamental difference between how PA and ML acceleration products decide which tests to skip?',
    expectedKeywords: ['dependency', 'graph', 'rule', 'historical', 'classifier'],
    feedbackRight:
      'Exactly right — PA uses rule-based dependency graphs built before/during preceding builds, whereas ML trains classifiers on historical commit & test tendencies.',
    feedbackPartial:
      'Close! PA relies on rule-based dependency graphs to skip irrelevant tests, while ML relies on historical data to train classifiers that recommend test subsets.',
    quote:
      'Program Analysis (PA) acceleration products rely on rule-based analysis conducted before the build process... CI acceleration products based on Machine Learning (ML) rely on historical tendencies to determine when steps can be safely skipped.',
    location: 'Sec. I, quoted',
  },
  'sec-2-a': {
    question: 'Why did the authors restrict their dataset to Python and pytest, and what threat does this create?',
    expectedKeywords: ['only', 'supported', 'stable', 'external', 'validity'],
    feedbackRight:
      'Nailed it! Python is the only language supported by both tools, pytest has a more stable performance profile, and this creates an external threat to validity.',
    feedbackPartial:
      'Notice both reasons and the threat: Python was chosen because both products support it, pytest for stability, and the authors flag this as an external threat to validity.',
    quote:
      'We focus on Python because it is the only language that is supported by both of our selected acceleration products... The lack of variegation with respect to community, programming language and test framework might be considered an external threat to the validity of this study.',
    location: 'Sec. II-A, quoted',
  },
  'sec-2-b': {
    question: 'How did the authors narrow 29,849 pytest repositories down to just 10 projects?',
    expectedKeywords: ['commit', 'file', 'test', 'domain', 'rank'],
    feedbackRight:
      'Right — they ranked projects by commits, files, and test cases, selected top-ranked projects from distinct domains, and removed outliers with <10 tests and >20,000 files.',
    feedbackPartial:
      'They ranked repos by activity/code/test scale (commits, files, test cases), diversified across 10 domains, and filtered extreme low-test outliers.',
    quote:
      'We inspect the number of commits, files and test cases... To obtain a diverse set of projects from which reliable conclusions can be drawn, we exclude projects from previously sampled domains.',
    location: 'Sec. II-B, quoted',
  },
  'sec-2-c': {
    question: 'Why did the authors manually label commits instead of trusting GitHub CI check statuses directly?',
    expectedKeywords: ['inconsisten', 'local', 'pass', 'fail', 'dependency'],
    feedbackRight:
      'Sharp catch! GitHub CI checks sometimes disagreed with local reproduction (e.g., cloud-custodian f3719bf failed in CI but passed locally), so inconsistent commits were excluded.',
    feedbackPartial:
      'GitHub CI checks were inconsistent with local builds (such as flake8 plugin version conflicts or CI-only failures), so they manually verified and excluded inconsistent commits.',
    quote:
      'We conduct this manual labelling because of the inconsistency in CI checks for different commits... We choose to exclude any of these inconsistent commits from our trustworthiness assessment.',
    location: 'Sec. II-C, quoted',
  },
  'sec-2-d': {
    question: 'What data was used to train the ML acceleration product before evaluating the 50 failing commits?',
    expectedKeywords: ['50', 'passing', 'historical', 'untrained', 'previous'],
    feedbackRight:
      'Exactly — the ML model trained on 50 passing commits (plus prior failing commits starting from the 2nd failing commit; the 1st failing commit used an untrained classifier!).',
    feedbackPartial:
      'Look closely at Sec. II-D: the training set came from 50 passing-build commits (and the 1st failing commit was guided by an untrained ML classifier)—a critical detail for judging fairness!',
    quote:
      'In this paper, the complete training set we applied comes from the 50 passing-build commits we selected in DE1... The acceleration of the first failing-build commit is guided by the untrained machine learning classifier.',
    location: 'Sec. II-D, quoted',
  },
  'sec-3-obs1': {
    question: 'How is trustworthiness defined mathematically in Equation (1), and why can it never exceed 1?',
    expectedKeywords: ['ef', 'ratio', 'fewer', 'skip', 'subset'],
    feedbackRight:
      'Spot on! Trustworthiness = EF_A / EF_U (accelerated errors & failures over non-accelerated ones). Because acceleration only skips tests, it cannot find more failures than running the full suite.',
    feedbackPartial:
      'Equation (1) defines trustworthiness = EF_A / EF_U. Since accelerated builds run fewer tests, they cannot uncover more errors/failures than the unaccelerated baseline, capping the ratio at 1.',
    quote:
      'Since the studied acceleration products results in fewer tests run by the build, the resulting acceleration cannot identify more errors and failures than the non-accelerated build. Thus, this fraction cannot exceed 1.',
    location: 'Sec. III (Eq. 1), quoted',
  },
  'sec-3-obs23': {
    question: 'Why did trustworthiness drop to 0% on some NumPy and asciinema commits, and what did Observation 3 find about ML parameter tuning?',
    expectedKeywords: ['few', 'small', 'skip', 'optimal', 'parameter', '25', '50'],
    feedbackRight:
      'Great synthesis! NumPy (<=2 failures) and asciinema (<=3 failures) have so few original failures that skipping them drops trustworthiness straight to 0%, and across 198 ML settings no parameter stays optimal (best is only top 25%–50% of commits).',
    feedbackPartial:
      'Two key points: (1) projects with only 2–3 original failures drop to 0% if those tests are skipped; (2) across 198 ML confidence/target settings, no single setting is consistently optimal.',
    quote:
      'When the PA-product skipped test cases, the accelerated build failed to run any erroneous or failing test cases, leading to a trustworthiness value of 0%... This indicates that there are no ideal target and confidence settings in ML-accelerated builds.',
    location: 'Sec. III (Obs. 2 & 3), quoted',
  },
  'sec-4': {
    question: 'What practical trade-off do the authors highlight for engineering teams adopting CI acceleration?',
    expectedKeywords: ['speed', 'correct', 'trust', 'pa', 'trade'],
    feedbackRight:
      'Exactly right — CI acceleration delivers 76%–81% speedup, but developers prioritize a correct build over a fast one, making PA currently more practical than ML.',
    feedbackPartial:
      'The authors stress balancing speed against correctness: developers prefer a trustworthy build over a fast one, and PA currently offers higher practical reliability than ML.',
    quote:
      'CI acceleration does speed up build but may come at the cost of trustworthiness... Developers often prioritize a correct build over a fast one.',
    location: 'Sec. IV, quoted',
  },
};

export const DEMO_PASS3: Pass3Data = {
  rebuildNotes:
    'To benchmark CI accelerators: filter GitHub Python/pytest projects, pick 10 diverse repos, replay 50 failing commits under baseline, PA (dependency graph), and ML (predictive test selection). Measure trustworthiness as EF_A / EF_U across all ML confidence/target thresholds.',
  hintHistory: [
    {
      id: 'hint-1',
      question: "Why did ML's full-alignment percentage look so low (0.03% on airflow) compared to PA (50%)?",
      hint: 'Check two things in Sec. II-D and Sec. III: (1) what commits were in the ML training set before the failing commits, and (2) how Table I defines "fully align" across all 198 parameter settings.',
    },
  ],
  rebuildDiff: {
    leftOut: [
      'Manual CI-outcome verification (DE2) to remove commits where GitHub CI disagreed with local pytest runs or plugin dependencies conflicted (Sec. II-C).',
      'Statistical validation of project-dependence using the Scott-Knott Effect Size Difference test (Sec. III, Obs. 2).',
      'Specifying that the ML model was trained on 50 passing commits plus prior failing commits (Sec. II-D).',
    ],
    added: [
      'Your reconstruction treated all 10 repos uniformly without accounting for low-failure repos (NumPy <=2, asciinema <=3) where skipping 2 tests drops trustworthiness to 0% (Sec. III, Obs. 2).',
    ],
    notChallenged: [
      'Training an ML predictive test selector on 50 passing commits (with almost no failure history) may severely handicap ML compared to real production repositories with thousands of historical failures (Sec. II-D).',
      'Generalizing from 1 PA tool (YourBase) and 1 ML tool (Launchable) on Python/pytest to all PA vs. ML CI accelerators (Sec. II-A).',
    ],
  },
  nuggets: [
    {
      id: 'nug-1',
      title: 'PA aligns +43.83pp more often than ML on failing builds',
      quote:
        'We find that when applied to known failing builds, PA-accelerated builds more often (43.83 percentage point difference across ten projects) align with the non-accelerated build results.',
      sourceRef: '[[Zeng 2024 - CI Accelerator Trustworthiness]] Abstract, Table I',
      synthesis: 'Both achieve strong speedup (80.98% PA, 75.96% ML), but PA is far more reliable at catching real failures.',
      status: 'kept',
    },
    {
      id: 'nug-2',
      title: 'Trustworthiness = EF_A / EF_U is brittle on low-failure commits',
      quote:
        'When the PA-product skipped test cases, the accelerated build failed to run any erroneous or failing test cases, leading to a trustworthiness value of 0%.',
      sourceRef: '[[Zeng 2024 - CI Accelerator Trustworthiness]] Sec. III (Obs. 2)',
      synthesis: 'In repos with only 1–3 failing tests per commit (NumPy, asciinema), missing 2 tests looks like total 0% trustworthiness.',
      status: 'kept',
    },
    {
      id: 'nug-3',
      title: 'No single ML target or confidence threshold stays optimal',
      quote:
        'the parameter setting with the highest trustworthiness (i.e., 81% confidence) is only the best setting 25% of the time.',
      sourceRef: '[[Zeng 2024 - CI Accelerator Trustworthiness]] Sec. III (Obs. 3), Fig. 2',
      synthesis: 'Static ML confidence/target thresholds fail to generalize across commits or across projects (max 14–18/50 commits).',
      status: 'kept',
    },
    {
      id: 'nug-4',
      title: 'Developers prefer a correct build over a fast one',
      quote:
        'Adams [9] showed that developers (at least those within the Linux kernel development context) prefer a correct build to a fast one, so CI acceleration that sacrifices correctness may not be appealing to stakeholders.',
      sourceRef: '[[Zeng 2024 - CI Accelerator Trustworthiness]] Sec. IV',
      synthesis: 'False passes cost more developer debugging time than the CI minutes saved.',
      status: 'proposed',
    },
  ],
  links: [
    {
      id: 'lnk-1',
      nuggetId: 'nug-1',
      nuggetTitle: 'PA aligns +43.83pp more often than ML on failing builds',
      targetTitle: '[[Gallaba 2021 - Accelerating CI]]',
      targetType: 'library',
      relation: 'contradicts',
      explanation: 'Challenges earlier optimism about CI acceleration consistency by isolating failing commits.',
      quoteBothSides: 'Gallaba 2021 reported consistent CI acceleration outcomes; Zeng 2024 finds PA fluctuates 40%–76% and ML drops to 0.03%–36.02% on failing builds.',
      status: 'accepted',
    },
    {
      id: 'lnk-2',
      nuggetId: 'nug-3',
      nuggetTitle: 'No single ML target or confidence threshold stays optimal',
      targetTitle: '[[My CI pipeline optimization notes]]',
      targetType: 'project',
      relation: 'changes',
      explanation: 'Suggests using dependency-graph test selection as a safety floor before layering ML test prioritization on top.',
      quoteBothSides: 'Zeng Sec. III Obs. 3 shows no ideal ML threshold across 198 settings; PA provides a deterministic dependency floor.',
      status: 'accepted',
    },
  ],
  openProblems: [
    {
      id: 'op-1',
      problem: 'Can a hybrid PA + ML accelerator keep PA’s safety while gaining adaptive ML speedups?',
      whyItMatters: 'PA still misses 24%–60% of failing builds due to greedy skipping, while pure ML is too unstable.',
      sourceNugget: 'PA aligns +43.83pp more often than ML on failing builds',
      kept: true,
    },
    {
      id: 'op-2',
      problem: 'How does ML trustworthiness change when trained on realistic multi-year failure histories instead of 50 passing commits?',
      whyItMatters: 'Sec. II-D’s small passing-only initial training set may understate ML’s ceiling in mature industrial repos.',
      sourceNugget: 'No single ML target or confidence threshold stays optimal',
      kept: true,
    },
    {
      id: 'op-3',
      problem: 'Do these findings generalize beyond Python/pytest to statically typed ecosystems (Java, Rust, Go)?',
      whyItMatters: 'Static typing enables far more accurate PA dependency graphs than dynamic Python.',
      sourceNugget: 'Sec. II-A external validity assumption',
      kept: true,
    },
  ],
  handoutMarkdown: `# Reading-Group Handout: Zeng et al. (IEEE Software 2024)
**Title:** How Trustworthy is Your CI Accelerator?  
**Source:** [ieeesw2024_zeng.pdf](https://rebels.cs.uwaterloo.ca/papers/ieeesw2024_zeng.pdf)  

## Main Thrust (Verified Summary)
- Re-executes 50 failing commits across 10 Python/pytest open-source projects (100,000 total builds) comparing Program Analysis (PA, YourBase) and Machine Learning (ML, Launchable) CI acceleration [Sec. I, Sec. II].
- PA achieves 80.98% average speedup and aligns with non-accelerated failing builds 43.83 percentage points more often than ML (40%–76% full alignment vs. 0.03%–36.02% for ML) [Sec. I, Abstract, Table I].
- Trustworthiness is statistically project-dependent (6 Scott-Knott ESD ranks), and ML exhibits no universally optimal target or confidence setting across 198 configurations [Sec. III, Fig. 2].

## Core Nuggets
1. **PA outperforms ML by +43.83pp on failing builds** [Abstract, Table I].
2. **Low-failure commits amplify skipping risk** (trustworthiness = EF_A / EF_U drops to 0% in NumPy/asciinema) [Sec. III, Obs. 2].
3. **No static ML threshold stays optimal** (best setting wins only 25%–50% of commits) [Sec. III, Obs. 3].

## Discussion Questions
1. **Fairness to ML:** How much of ML’s low score comes from training on only 50 passing commits (Sec. II-D) vs. inherent statistical instability?
2. **Hybrid CI Acceleration:** Could we use PA dependency graphs for must-run tests and ML only for prioritizing the remaining suite?
3. **Static vs. Dynamic Languages:** Would PA’s advantage widen even further in Java/TypeScript/Rust where call graphs are statically typed?`,
};

export const DEMO_TRIAGE: TriageResult = {
  ranked: [
    {
      title: 'How Trustworthy is Your CI Accelerator? (IEEE Software 2024)',
      score: 98,
      reason: 'Directly benchmarks PA vs. ML CI acceleration trustworthiness across 100,000 builds.',
    },
    {
      title: 'What Helped, and What Did Not? Evaluation of CI Improvement Strategies (ICSE 2021)',
      score: 93,
      reason: 'Maps the full landscape of CI caching, phase skipping, and test selection trade-offs.',
    },
    {
      title: 'Accelerating CI by Caching Environments and Inferring Dependencies (IEEE TSE 2021)',
      score: 90,
      reason: 'Prior baseline from the same research group that Zeng et al. challenge on failing builds.',
    },
    {
      title: 'Machine Learning Regression Techniques for Test Case Prioritization in CI (SANER 2022)',
      score: 86,
      reason: 'Core ML predictive test selection baseline contrasted against Program Analysis.',
    },
  ],
  outliers: [
    {
      title: 'PaperTrail: A Claim-Evidence Interface for Grounding Provenance in LLM-Based Scholarly Q&A (CHI 2026)',
      reason: 'HCI verification outlier—offers a fresh lens on checking automated tool claims.',
    },
    {
      title: 'Build Systems à la Carte: Theory and Practice (JFP 2020)',
      reason: 'Programming-languages theory outlier formalizing incremental build soundness.',
    },
    {
      title: 'FlashAttention-3: Fast and Accurate Attention with Asynchrony and Low-Precision (NeurIPS 2024)',
      reason: 'ML systems/hardware outlier far from software testing—guards against echo chamber.',
    },
    {
      title: 'The Lean 4 Theorem Prover and Programming Language (CADE 2021)',
      reason: 'Machine-checked proof verification—interesting parallel to sound test skipping.',
    },
    {
      title: 'Attention Is All You Need (NeurIPS 2017)',
      reason: 'Foundational deep-learning architecture outlier outside software engineering CI.',
    },
  ],
};

export const DEMO_PASS2_STORY: PaperStoryBrief = {
  headline:
    'Trying to speed up software testing by skipping tests can backfire — rule-based shortcuts catch far more real bugs than AI guesswork.',
  setting:
    'When programmers update code, an automated test robot (Continuous Integration, or CI) runs hundreds of checks to make sure nothing broke. Running every single check on every tiny edit takes a long time and burns lots of server money.',
  problem:
    'To save time, companies use "CI accelerators" that skip tests they think are unnecessary. But if an accelerator skips the exact test that would have caught a real bug, broken code slips through — making the speedup untrustworthy.',
  bigIdea:
    'The authors asked a simple question: when a code change actually breaks something, how often do two popular shortcut styles — strict code-dependency rules (Program Analysis) vs. AI prediction (Machine Learning) — still catch the failure?',
  howTested:
    'They picked 10 active Python open-source projects, gathered 50 real failing code changes and 50 passing ones per project (1,000 commits total), and replayed each change three ways: running every test normally, using a rule-based accelerator (YourBase), and using an ML predictor.',
  discoveries: [
    'On failing code changes, the rule-based shortcut (Program Analysis) agreed with the full test suite 43.83 percentage points more often than the AI shortcut (Machine Learning).',
    'Neither shortcut was perfect everywhere — trustworthiness varied a lot from project to project, showing there is no one-size-fits-all accelerator.',
    'Machine learning shortcuts struggled most when a bug only broke 1 or 2 specific tests, because skipping even one key test hides the failure.',
  ],
  analogy:
    'Think of airport security trying to move lines faster: Program Analysis checks every bag that actually connects to a flagged flight (following strict rules), while Machine Learning guesses which bags look risky from past patterns — faster, but way easier to miss a rare hidden item.',
  watchOutFor: [
    'All 10 projects are Python repositories using pytest — check whether the results might change for compiled languages like C++ or Java.',
    'Notice why the authors had to manually label failing commits instead of blindly trusting GitHub status badges (Sec. II-C).',
    'Watch how the ML model was trained and tuned — could better features or thresholds narrow the 43.83-point gap?',
  ],
  jargonGlossary: [
    { term: 'Continuous Integration (CI)', plain: 'An automated robot that compiles and tests code every time a developer saves a change.' },
    { term: 'CI Accelerator', plain: 'A smart shortcut tool that skips tests it thinks are unaffected to make builds finish faster.' },
    { term: 'Program Analysis (PA)', plain: 'Tracing exact links in the code (which functions call which tests) using deterministic rules.' },
    { term: 'Build Alignment', plain: 'Whether the fast shortcut gives the exact same PASS/FAIL verdict as running all tests.' },
  ],
};

export const INITIAL_LIBRARY: LibraryEntry[] = [
  {
    id: 'gallaba-2021-accelerating-ci',
    title: 'Accelerating Continuous Integration by Caching Environments and Inferring Dependencies',
    authors: 'Kelechi Gallaba, J. Ewart, Y. Junqueira, Shane McIntosh',
    year: 2021,
    decision: 'continue',
    nuggetsCount: 3,
    savedAt: '2026-10-12',
    fiveCsSummary: 'Evaluates CI caching and dependency inference; reports consistent CI outcomes across general builds.',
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
