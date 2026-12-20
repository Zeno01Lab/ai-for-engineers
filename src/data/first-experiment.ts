import paths from './learning/paths.json';
import units from './learning-path.json';
import resources from './knowledge/resources.json';

export const courseId = 'engineering-ai-first-experiment';
// A standalone copy of the site may contain only a subset of the curated paths.
export const coursePath = paths.find(p => p.id === courseId);
export const courseUrl = 'learn/' + courseId + '/';
export const planUrl = courseUrl + 'plan/';

export function source(id: string) {
  const match = resources.find(resource => resource.id === id);
  if (!match) throw Error('Missing experiment resource: ' + id);
  return match;
}
export function clip(key: string, label: string, range: string, task: string, start = 0, companion?: string) {
  const resource = source('video-lab-' + key);
  const url = new URL(resource.url);
  if (start) url.searchParams.set('t', start + 's');
  return {
    label, task, range, url: url.href, provider: resource.provider, title: resource.title,
    companion: companion ? source(companion) : null
  };
}

// The selection order lives in paths.json. These are the exercises that accompany each unit.
const lessons = {
  'first-step': {
    name: '预测任务', question: '还剩一小时，开机吗？', practice: 10,
    lead: '三份 3D 打印订单来自三个不同的下午。每次只有一台机器，60 分钟后必须归还。软件和模型，谁能帮你做决定？',
    takeaway: '从一张订单里分清输入、预测和实际结果。',
    task: '按 60 分钟上限选出决定不同的订单，再改一次上限。写出开机前能看到什么。',
    watch: clip('intro', 'CS229 第 1 讲 · 监督学习', '36:17–39:17', '留意房价例子。面积和售价分别对应订单中的哪两列？', 2177, 'video-stanford-see-supervised'),
    concept: 'Supervised learning · 监督学习',
    explain: '把过去的订单当作带答案的例题。开机前已有的软件估时是输入 x，完成后测到的分钟数是真值 y。这里的模型就是从旧订单中学出的一条估时规则。输入新单的 x，它就给出预测值 ŷ。',
    example: '订单 C 的 64 分钟是已知输入，59 分钟是模型的猜测。两者都不是真值。已有软件直接作决定的效果，就是新模型要比较的基线。',
    hint: '先各自按时间上限判断一次，再找决定不同的行。等于上限也允许开机。',
    answer: '默认上限 60 分钟。A 两种方案都开机，B 和 C 都是原软件推迟、模型开机。选之前还要知道超时和白白推迟各损失多少。真实用时到第 3 关再揭晓。',
    transfer: '如果助手说“可以开机”，但查询工具没有返回归还时间呢？',
    resolution: '先查清时间上限。如果没有这条信息，即使预测完全准确，也无法判断来不来得及。模型建议和工具确认要分开。',
    check: '我能指出预测时有哪些输入，以及什么时候才能得到真值。'
  },
  'first-prediction': {
    name: '线性回归', question: '模型为什么要减掉几分钟？', practice: 17,
    lead: '软件的估时可能有固定偏差。先不增加任何新特征，只让程序从四条旧记录中学一个修正量 b。',
    takeaway: '手算模型唯一的参数，再给新订单作预测。',
    task: '对四份旧单逐一算差、求平均。用同一个修正量给 A、B、C 三单估时。',
    watch: clip('linear', 'CS229 第 2 讲 · 线性回归', '09:35–14:35', '看到直线时暂停。指出哪里是观测点、哪里是预测值，平移直线会改变什么？', 575, 'video-stanford-see-linear'),
    concept: 'Linear regression · 线性回归',
    explain: '用直线 ŷ = x + b 拟合。斜率固定为 1，只上下移动直线。让预测与实际的平方差之和尽可能小，最佳 b 就是所有“实际 − 原估”的平均值。',
    example: '从旧记录求出 b 叫训练。对新订单只代入 x，保持 b 不变，叫推理。这里的 b 与用时同为分钟。若预测总是偏长，修正量应当是负数。',
    hint: '第一单是 27 − 31 = −4。把四个差相加再除以 4。估算 C 时只用 64 和你算出的 b。',
    answer: '偏差为 −4、−5、−6、−5，平均是 −5 分钟。新订单 A、B、C 的预测为 40、56、59 分钟。训练时没有看这三单的实际用时。',
    transfer: '换一台打印机，保持原估不变，四份旧单的实测都增加 4 分钟。新的修正量是多少？',
    resolution: '每个“实际 − 原估”都增加 4，原平均 −5 变为 −1。只有新机器的偏差也稳定时，才适合继续用常数修正。',
    check: '我能用四条旧记录求出 b，并说明预测新订单时哪个量保持不变。'
  },
  basecamp: {
    name: '评价与泛化', question: '没见过的新订单，估得更准吗？', practice: 15,
    lead: '现在揭开三份新订单的实测时间。两套方法都已固定。用同一批订单，分别计算每次预测差了几分钟。',
    takeaway: '用留出的数据比较平均绝对误差，避免提前看答案。',
    task: '算出两种方法的平均绝对误差（MAE），找到模型反而估得更差的一单。',
    watch: clip('generalize', 'CS229 第 3 讲 · 欠拟合与过拟合', '04:04–09:37', '观察三条拟合曲线。为什么紧贴旧数据的曲线未必能预测下一个点？', 244, 'video-stanford-see-generalization'),
    concept: 'Generalization · 泛化',
    explain: '平均绝对误差 MAE 是把每次预测和实测相差的分钟数取绝对值，再求平均。先取绝对值，提前和延迟就不会互相抵消。',
    example: '训练集用来学参数，验证集用来挑模型或定规则，测试集留到最后。这里用四条旧单训练，三条新单只作一次测试。若用这三单调过 b，就要另留新的测试数据。',
    hint: '分别按列计算。C 单原估差 |64 − 62| = 2，模型差 |59 − 62| = 3。',
    answer: '原估误差是 5、5、2，平均 4 分钟。模型误差是 0、0、3，平均 1 分钟。模型在这三条记录上平均更准，但在 C 上误差更大。三条记录不能证明长期表现。',
    transfer: '同一个零件重复打印 20 次，想知道模型遇到新零件的表现。怎样划分？',
    resolution: '按零件编号整组划分，避免同一个零件同时出现在训练和测试中。如果关心未来订单，则应按时间留出后续批次。',
    check: '我能算出两组 MAE，并解释为什么测试集不能反复用于调参。'
  },
  'first-category': {
    name: '分类与阈值', question: '误差小了，排期也会更好吗？', practice: 10,
    lead: '把分钟数变成“开机”或“推迟”。现实上限仍是 60 分钟。尝试改变模型的开机门槛，观察两种错误怎样变化。',
    takeaway: '区分预测一个数值和据此作决定，认出误放和漏放。',
    task: '把门槛从 60 调到 58 分钟。各记一次误放和漏放的数量，解释为什么会变。',
    watch: clip('generalize', 'CS229 第 3 讲 · 为什么做分类', '49:49–54:11', '只看分类动机。连续结果和类别结果各能回答什么问题？', 2989, 'video-stanford-see-generalization'),
    concept: 'Decision threshold · 决策阈值',
    explain: '把“能按时完成”当成正类。开机却超时是假阳性，也叫误放。推迟了本来能完成的订单是假阴性，也叫漏放。阈值控制的是行动，不会改变真实用时。',
    example: '本题先用回归预测时长，再按阈值作二分类决定。没有额外训练分类器。规则越保守，超时风险可能降低，也可能错过原本能做的订单。',
    hint: '只比较模型估时与开机阈值。判断是否犯错时，再把实际用时与固定的 60 分钟相比。',
    answer: '阈值为 60 时，模型三单都开机，C 超时，所以误放 1、漏放 0。原软件推迟 B 和 C，错过 B。两者各错一次，错误类型不同。',
    transfer: '将阈值改成 58 分钟，这三单都判断正确。可以对外承诺再也不会超时吗？',
    resolution: '不能。58 是看了这几条结果后才想到的选择。要用独立验证数据选门槛，再拿未来未见过的订单测一次。',
    check: '我能指出哪一单被误放，哪一单被漏放，并解释调整门槛的代价。'
  },
  'experiment-design': {
    name: '实验与基线', question: '同样错一单，应该选哪套方案？', practice: 15,
    lead: '回到开机上限 60 分钟的原始规则。原软件错过了能按时完成的 B，模型让 C 超时。假设每次错误要付出固定的代价，哪套方案损失更小？',
    takeaway: '通过一次代价翻转，设计下一轮公平的比较。',
    task: '交换超时和误推迟的代价。写下两次选择，并规划下一批公平测试。',
    watch: clip('metrics', '吴恩达 · 满足约束与优化指标', '从头看完这节短课', '记录一个必须满足的条件和一个希望优化的量。超时若绝对禁止，还能只看平均成本吗？'),
    concept: 'Baseline · 基线',
    explain: '基线是实际可用的参照办法。这里保留原软件，给两种方案完全相同的订单、可用信息和时间上限。总损失等于超时次数乘每次超时代价，加上误推迟次数乘每次误推迟代价。',
    example: '在实验前约定主指标、不能违反的要求、测试批次和试验次数。如果超时绝对不可接受，先剔除违反硬约束的方案，再在其余方案中比较损失。数据不足时允许暂不采用模型。',
    hint: '当前样例中原软件只有一次误推迟，模型只有一次超时。若两种代价相同，允许平局。',
    answer: '初始设定下，原软件损失 1 点，模型损失 10 点。交换代价后，模型更划算。MAE 没变。重新测试前要先固定门槛，保留两套方法在同一批新单上的全部结果。',
    transfer: '只记录已经开机的订单，能知道推迟的订单有多少本来来得及吗？',
    resolution: '不能直接知道。缺少被推迟订单按原条件打印的实测值。可在另行安排的可比时段做抽样复测，注明工况差异和额外预算。本例假设三单均有历史真值。',
    check: '我能写出基线、硬约束、错误成本和公平的下一批测试安排。'
  },
  vectors: {
    name: '向量与矩阵', question: '一份订单能变成哪几个数？', practice: 10,
    lead: '想让模型多看一点信息。你只能使用开机前拿得到的数据。挑出有效的数值特征，把一份订单写成一行。',
    takeaway: '把样本和特征排成矩阵，剔除不该出现的答案。',
    task: '为订单 C 选出可用的列，写出每列的单位和三份订单组成的矩阵形状。',
    watch: clip('vectors', '3Blue1Brown · 向量究竟是什么？', '第 1 章，约 10 分钟', '看完坐标表示后，试着给订单的每个坐标取名。顺序交换会怎样？', 0, 'video-lab-vectors-zh'),
    concept: 'Feature vector · 特征向量',
    explain: '向量是一组有固定顺序的数。用一行表示一个样本，每一列代表同一种特征。多行叠起来就是特征矩阵 X。模型要预测的实际用时另外放在 y 中。',
    example: '列顺序约定为原估分钟、层数、预计用料克数。同一列在所有订单中都要使用相同单位。模型如果在下单时预测，就不能拿打印结束后的读数当输入，这种提前使用未来信息的现象叫数据泄漏。',
    hint: '区分“预计用料”和“实际称重”。行数等于订单数，列数等于每单保留的特征个数。',
    answer: '可用原估时长、切片层数、预计用料。C 的向量是 [64, 320, 18]。三份订单构成 3 × 3 的 X。实测用时放在 y，打印后的称重也不能用来预测开机前的问题。',
    transfer: '训练时第三列用克，上线时换成毫克。列数没变，模型能直接用吗？',
    resolution: '不能。先统一单位，检查列的名字和顺序，再应用训练阶段确定的变换。矩阵形状正确只排除了形状问题。',
    check: '我能写出一行特征、各列单位和矩阵形状，并指出不能使用的未来信息。'
  },
  gradient: {
    name: '梯度下降', question: '模型怎么一步步学到 −5？', practice: 20,
    lead: '回到第 2 关的四份旧订单。先假装不知道最佳修正量，让 b 从 0 开始。先预测更新后的位置，再看它怎样沿曲线移动。',
    takeaway: '从一次真实计算看懂梯度的方向、步长和损失。',
    task: '从 b = 0 手算两步。重置后把学习率改为 2，再算两步，比较损失曲线。',
    watch: clip('linear', 'CS229 第 2 讲 · 梯度下降', '26:17–34:17', '先看更新方向，再暂停手算。把老师的参数换成这里的 b。需要更完整的推导可看到 44:22。', 1577, 'video-stanford-see-linear'),
    concept: 'Gradient descent · 梯度下降',
    explain: '训练损失 J 取四条记录的平方误差平均值的一半，每个误差是 x + b − 实际。梯度就是这条曲线在当前位置的斜率。本题对 b 求导得到四个误差的平均值，也就是 b + 5。正梯度说明往右走会升高，更新时向反方向走。',
    example: '新 b = 旧 b − 学习率 × (旧 b + 5)。这里 J = 0.5 × (b + 5)² + 0.25，最低点在 −5。训练时沿曲线更新 b。推理时固定 b，只输入新订单的 x。第 3 关报告的 MAE 仍用分钟表示。',
    hint: '初始 b = 0，梯度为 5。将学习率乘以 5，再从当前 b 中减掉这个量。允许保留两位小数。',
    answer: '学习率 0.5 时，b 从 0 到 −2.5，再到 −3.75，逐渐靠近 −5。学习率 1 一步到达，1.5 会来回靠近，2 会在 0 与 −10 间往复。换了损失曲线，稳定的学习率也会变。',
    transfer: '若起点改为 −7，学习率仍为 0.5，应该朝哪边走？',
    resolution: '梯度是 −2，所以新 b = −7 − 0.5 × (−2) = −6。此时应该向右，不能机械地每次把 b 减小。',
    check: '我能手算一次更新，解释它为什么向这个方向走，并举出步子太大的现象。'
  },
  'neural-camp': {
    name: '神经网络', question: '多一个神经元，能多学什么？', practice: 20,
    lead: '假设长任务需要额外修正。给原来的直线加一条分支。原估时长超过 60 分钟时，这条分支才会产生非零输出。',
    takeaway: '手算一次前向传播，区分表达能力与实际改进。',
    task: '分别输入 64 和 45，算隐藏单元和最终估时。设计一次与简单规则的对照。',
    watch: clip('network', '3Blue1Brown · 神经网络的结构', '第 1 章，约 19 分钟', '找出输入、隐藏层、权重与输出。只需理解数字怎样逐层传递，视频中的激活函数可与本题不同。', 0, 'video-lab-network-zh'),
    concept: 'Activation · 激活函数',
    explain: 'ReLU 将负数截成 0，正数保持原样。隐藏单元 h = max(0, x − 60)，输出 ŷ = x − 5 + 0.5h。这里 x 直接传到输出，另一条路经过隐藏单元，再把两路相加。',
    example: 'x ≤ 60 时，预测还是 x − 5。超过 60 后每增加 1 分钟，预测增加 1.5 分钟。这个拐点来自非线性激活。题中权重由人指定，用来演示计算，并没有在新样本上训练或验证。',
    hint: '先求 x − 60。若为负就把 h 记为 0，再把 h 的一半加回原模型的预测。',
    answer: 'x = 64 时，h = 4，预测 59 + 2 = 61 分钟。x = 45 时，h = 0，预测仍为 40。这个例子也能用一条分段规则实现，不能仅凭旧订单决定换模型。',
    transfer: '换个场景。软件构建能不能赶上发布窗口？怎样验证一个新模型值得上线？',
    resolution: '可用开跑前的改动文件数、任务类型、机器配置。以现有估时或同类任务中位数为基线，按时间留出新批次。分别统计误放造成的超窗和不必要的延后。若分段规则同样好，保留简单方案。',
    check: '我能算出隐藏单元和最终输出，说明拐点从哪里来，并设计一次独立比较。'
  }
};

export const stages = (coursePath?.unitIds ?? []).map(id => {
  const unit = units.find(u => u.id === id)!;
  const lesson = lessons[id as keyof typeof lessons];
  return { ...lesson, unit, id, total: unit.minutes + lesson.practice };
});

export const extensions = [
  {
    id: 'models', title: '用数据选模型', english: 'Applied ML', after: '第 6 关后可选',
    watch: clip('trees','StatQuest · 回归树','看完第一个回归树例子','看一个分裂条件如何把数值分成两组，以及叶子上为什么取平均。'),
    exercise: '拿四份旧单，以原估 45 分钟为界分两组。每个叶子用组内实际时间的均值作预测。原估为 42 和 64 的新订单，各会得到几分钟？',
    answer: '左叶 (27 + 37) / 2 = 32，右叶 (48 + 65) / 2 = 56.5。切点事先给定，正式训练要在训练集上选切点。再拿一批未见订单，把原估、偏移模型、树模型一起比较。',
    deliver: '用新订单检验回归树，决定是否替换原软件。'
  },
  {
    id: 'optimize', title: '减少昂贵的试验', english: 'Bayesian optimization', after: '第 5 关后可选',
    watch: clip('bayesian','INFORMS · 贝叶斯优化','从开头选看 12 分钟','留意为什么要用模型决定下一次实验。先跳过高斯过程的推导。'),
    exercise: '打印质量必须合格。两种设置均过初筛，节约用时的预测均值分别为 12、11 分钟，不确定性分别为 0.5、2.5。按“均值 + 权重 × 不确定性”选最大者。权重取 0 和 1，各试谁？',
    answer: '权重为 0 选第一组，为 1 时第二组 13.5 超过第一组 12.5。权重 0.5 时打平。这是简化的选点规则。实测后需要更新预测，质量仍要单独确认。',
    deliver: '在三次试验的预算内探索新设置，再从满足质量要求的方案中做取舍。'
  },
  {
    id: 'agents', title: '让 AI 查资料、用工具', english: 'LLMs & agents', after: '第 8 关后可选',
    watch: clip('llms','3Blue1Brown · 大语言模型速览','从头看完这节短课','听懂语言模型如何根据上下文预测下一个词元。想查到今天的排期，还缺哪一步？'),
    exercise: '工单说“今天要交付”。助手根据上周记录估时 59 分钟，日历工具返回空值。它能直接回复“已排好”吗？请写出下一步只读查询和停止条件。',
    answer: '不能。先查当天机器的可用时段和时区，缺字段或超时就停止并请求确认。即使时段足够也只得到排期建议，真正写入后还要核对回执。用固定脚本作对照，记录缺信息时谁会误报成功。',
    deliver: '从下一个词元到带回执的排期助手，练习检索、调用工具、处理失败和验收结果。'
  }
];
