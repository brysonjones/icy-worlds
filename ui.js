const globe = document.getElementById('globe')
document.querySelectorAll('[data-control]').forEach(button => {
  button.addEventListener('click', () => {
    globe.dispatchEvent(new CustomEvent('globe-control', { detail: button.dataset.control }))
  })
})

// Fixed positions keep the star field stable during rotation and resize.
const stars = document.querySelector('.stars')
for (let i = 0; i < 46; i++) {
  const star = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
  star.setAttribute('cx', (i * 163) % 1030 - 80)
  star.setAttribute('cy', (i * i * 23) % 773 + 12)
  star.setAttribute('r', i % 3 + 1)
  stars.append(star)
}
