<script setup>
import { learner, lessons } from '../data.js'
const interestStats = learner.interests.map(name => ({
  name,
  count:lessons.filter(lesson => !lesson.demo && lesson.interests?.includes(name)).length
}))
</script>
<template>
  <section class="learner-profile" aria-label="Профиль ученика">
    <div class="learner-identity">
      <span class="learner-avatar" aria-hidden="true">{{ learner.name.slice(0,1) }}</span>
      <div><h2>{{ learner.name }}</h2><p>{{ learner.occupation }}</p></div>
    </div>
    <div class="interest-stats">
      <span v-for="interest in interestStats" :key="interest.name"><b>{{ interest.count }}</b>{{ interest.name }}</span>
    </div>
    <p class="interest-note">Учебные дни по интересам. Один урок может относиться к нескольким.</p>
  </section>
</template>
