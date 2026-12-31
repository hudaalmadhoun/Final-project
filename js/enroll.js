const form = document.getElementById("enroll-form");
const message = document.getElementById("enroll-message");

// إذا جاء الطالب من صفحة كورس نختار الكورس تلقائيًا
const id = new URLSearchParams(window.location.search).get("id");
if (id) form.elements.course.value = id;

form.addEventListener("submit", event => {
  event.preventDefault(); // لا يوجد خادم، فلا نعيد تحميل الصفحة
  const name = form.elements.name.value.trim();
  if (name.length < 3) {
    message.textContent = "اكتب اسمك (٣ أحرف على الأقل).";
    return;
  }
  const student = {
    name: name,
    email: form.elements.email.value,
    age: form.elements.age.value,
    course: form.elements.course.value,
    level: form.elements.level.value,
    notes: form.elements.notes.value
  };
  try {
    const list = JSON.parse(localStorage.getItem("enrollments")) || [];
    list.push(student);
    localStorage.setItem("enrollments", JSON.stringify(list));
    message.textContent = "تم تسجيلك يا " + name + "! حُفظ الطلب في هذا المتصفح.";
    form.reset();
  } catch (error) {
    message.textContent = "تعذّر الحفظ في هذا المتصفح.";
  }
});
