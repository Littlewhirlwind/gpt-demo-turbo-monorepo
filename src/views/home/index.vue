<script setup lang="ts">
import { ChatSearch } from '@/components/Search';
import { generateUUID } from '@/utils/uuid';
import logo from '@repo/assets/svg/logo.svg'
import { searchParams } from '@/stores/search-content';

const router = useRouter()
const questionLisr = [
  { question: '2025年深圳能源资源综合开发有限公司的信息？以及该公司环保板块的应收账款周转率是多少？', id: generateUUID(), color: "#f85520" },
  { question: '2025年深圳妈湾电力有限公司煤电板块的归母净资产和为多少？', id: generateUUID(), color: "#fdad70" },
  { question: '2025年深圳妈湾电力有限公司煤电板块的归母净资产分别为多少？', id: generateUUID(), color: "#febf4b" },
  { question: '2024年7月深圳能源光明电力有限公司气电板块的资本公积_其他是多少?', id: generateUUID(), color: "#666" },
  { question: '2024年河源电厂燃机主板块的装机容量占比是多少？', id: generateUUID(), color: "#666" },
]

function sendMessage() { }

//点击问题
function clickQuestion(item: { question: string }) {
  const params = {
    query: item.question,
    id: generateUUID()
  } as any
  const searchStore = searchParams()
  searchStore.setContent(params)
  router.push({
    path: `/chat`,
  })

}
</script>

<template>
  <div class="home">
    <div class="home-logo">
      <div class="logo-icon">
        <img :src="logo" alt="logo" loading="lazy">
      </div>
    </div>
    <h3 class="home-title">我是深能智能问答助手，有任何问题，都来找我呀！</h3>
    <p class="home-desc">你可通过我获取深能的数据，可获得基于多维度指标进行专业分析，为决策提供多维度分析结果和数据支撑。</p>
    <div class="send-msg">
      <ChatSearch :detail-page="false" :new-page="false" @send-msg="sendMessage"
        :autosize="{ minRows: 4, maxRows: 4 }" />
    </div>
    <div class="suggested-questions">
      <p class="suggested-title">猜你想问:</p>
      <ul class="question-list">
        <li v-for="(item, index) in questionLisr" :key="item.id" class="question-item" @click="clickQuestion(item)">
          <span class="question-number" :style="{ color: item.color }">{{ index + 1 }}</span>
          <span class="question-text">{{ item.question }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped lang="scss">
.home {
  height: 100%;
  background: #f6f6f6;
  padding: 70px 20px 20px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
  overflow-y: auto;
}

.home-logo {
  margin-bottom: 30px;
  text-align: center;
}

.logo-icon {
  width: 80px;
  height: 80px;
  background: var(--primary-color);
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;

  img {
    width: 55px;
    height: 55px;
  }

  span {
    color: #ffffff;
    font-size: 32px;
    font-weight: bold;
  }
}

.home-title {
  font-size: 36px;
  font-weight: 600;
  color: #333333;
  text-align: center;
  margin: 0 0 20px 0;
  line-height: 1.4;
  font-family:
    'PingFang SC',
    'PingFang SC-500';
}

.home-desc {
  color: #666666;
  text-align: center;
  margin: 0 0 40px 0;
  line-height: 1.6;
  font-size: 20px;
}

.send-msg {
  width: 100%;
  max-width: 1008px;
  margin-bottom: 50px;
}

.suggested-questions {
  width: 100%;
  max-width: 1008px;
}

.suggested-title {
  color: #333333;
  margin: 0 0 12px 0;
}

.question-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.question-item {
  display: flex;
  align-items: flex-start;
  padding: 4px 10px;
  background: linear-gradient(to right, #faeedd, #f6f6f6);

  transition: all 0.3s ease;
  cursor: pointer;

  &:hover {
    transform: translateY(-2px);
  }
}

.question-number {
  font-size: 16px;
  margin-right: 16px;
  min-width: 24px;
  text-align: center;
}

.question-text {
  font-size: 16px;
  color: #666;
  line-height: 1.5;
  flex: 1;
}

// 响应式设计
@media (max-width: 768px) {
  .home {
    padding: 30px 16px;
  }

  .home-title {
    font-size: 24px;
    margin-bottom: 16px;
  }

  .home-desc {
    font-size: 14px;
    margin-bottom: 30px;
  }

  .logo-icon {
    width: 60px;
    height: 60px;

    span {
      font-size: 24px;
    }
  }

  .question-item {
    padding: 16px;
  }

  .question-text {
    font-size: 14px;
  }
}

@media (max-width: 480px) {
  .home {
    padding: 20px 12px;
  }

  .home-title {
    font-size: 20px;
  }

  .home-desc {
    font-size: 13px;
  }

  .send-msg {
    margin-bottom: 40px;
  }
}
</style>
