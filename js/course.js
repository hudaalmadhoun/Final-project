// نقرأ رقم الكورس من الرابط مثل: course.html?id=idea
const lessons = modules["academy-curriculum.js"].lessons;
const id = new URLSearchParams(window.location.search).get("id");
const course = lessons.find(item => item.id === id) || lessons[0];

document.title = course.title + " | Mirsal Go";
document.getElementById("course-title").textContent = course.title;
document.getElementById("course-meta").textContent = "المدة: " + course.minutes + " دقائق";
document.getElementById("course-goal").textContent = course.goal;
document.getElementById("course-task").textContent = course.task;

const list = document.getElementById("course-points");
course.lesson.forEach(point => {
  const item = document.createElement("li");
  item.textContent = point.title + ": " + point.text;
  list.appendChild(item);
});

// الفيديو وصورته وترجمته
const video = document.getElementById("course-video");
video.poster = "assets/lectures/" + course.id + ".webp";
video.src = "assets/lectures/" + course.id + ".mp4";
const track = document.createElement("track");
track.kind = "captions";
track.srclang = "ar";
track.label = "العربية";
track.src = offlineCaptionUrl(course.id);
video.appendChild(track);

document.getElementById("enroll-link").href = "enroll.html?id=" + course.id;
document.getElementById("start-link").href = "academy.html#" + course.id;
