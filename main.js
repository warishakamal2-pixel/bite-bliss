$(function () {
  const cart = new Map();
  const menuById = new Map();
  const deliveryCharge = 150;
  const reviewStorageKey = "biteBlissFeedback";
  const reviewPageSize = 6;
  const maxDisplayedReviews = 45;
  let menuItems = [];
  let submittedReviews = [];
  let sampleReviews = [];
  let currentReviewPage = 1;
  const formatPrice = (price) => `Rs. ${price.toLocaleString()}`;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[character];
    });
  }

  function loadSubmittedReviews() {
    let savedReviews;
    try {
      savedReviews = window.localStorage.getItem(reviewStorageKey);
    } catch (error) {
      console.error("Could not access browser feedback storage.", error);
      $("#feedbackStatus").text(
        "Browser storage is unavailable. You can still leave feedback during this visit.",
      );
      return [];
    }

    if (!savedReviews) {
      return [];
    }

    try {
      const parsedReviews = JSON.parse(savedReviews);
      if (!Array.isArray(parsedReviews)) {
        throw new Error("Saved feedback must be a list.");
      }

      return parsedReviews.filter(function (review) {
        return (
          review &&
          typeof review.id === "string" &&
          typeof review.name === "string" &&
          typeof review.dishId === "string" &&
          typeof review.dishName === "string" &&
          Number.isInteger(review.rating) &&
          review.rating >= 1 &&
          review.rating <= 5 &&
          typeof review.comment === "string"
        );
      });
    } catch (error) {
      console.error("Could not read saved feedback.", error);
      $("#feedbackStatus").text(
        "Previously saved feedback could not be read. You can submit a new review.",
      );
      return [];
    }
  }

  function saveSubmittedReviews() {
    try {
      window.localStorage.setItem(
        reviewStorageKey,
        JSON.stringify(submittedReviews),
      );
      return true;
    } catch (error) {
      console.error("Could not save feedback in this browser.", error);
      return false;
    }
  }

  function getDishReviews(dishId) {
    return getDisplayedReviews().filter(function (review) {
      return review.dishId === dishId;
    });
  }

  function renderStars(rating) {
    const fullStars = Math.round(rating);
    return `${"★".repeat(fullStars)}${"☆".repeat(5 - fullStars)}`;
  }

  function createSampleReviews(dishes) {
    const comments = [
      "The flavors came together nicely, and the portion was satisfying.",
      "A comforting dish with fresh-tasting ingredients.",
      "Enjoyed the seasoning and the balance of flavors.",
      "A tasty choice for lunch, with a really good texture.",
      "The sauce paired well with the main ingredients.",
      "Well prepared and enjoyable from the first bite.",
      "A filling meal with a pleasant mix of flavors.",
      "The dish looked inviting and tasted just as good.",
      "A lovely option when you want something flavorful.",
    ];
    const ratings = [5, 4, 5, 5, 4, 5, 4, 5, 5];

    if (dishes.length === 0) {
      return [];
    }

    return Array.from({ length: 45 }, function (_, index) {
      const dish = dishes[index % dishes.length];
      return {
        id: `sample-review-${index + 1}`,
        dishId: dish.id,
        dishName: dish.name,
        rating: ratings[index % ratings.length],
        comment: comments[index % comments.length],
        isSample: true,
      };
    });
  }

  function getDisplayedReviews() {
    return submittedReviews
      .concat(sampleReviews)
      .slice(0, maxDisplayedReviews);
  }

  function renderFoodCard(dish) {
    const dishReviews = getDishReviews(dish.id);
    const averageRating = dishReviews.length
      ? dishReviews.reduce(function (total, review) {
          return total + review.rating;
        }, 0) / dishReviews.length
      : 0;
    const includesSampleRating = dishReviews.some(function (review) {
      // return review.isSample;
    });
    const ratingBadge = dishReviews.length
      ? `<span class="food-card-rating-stars" aria-hidden="true">${renderStars(averageRating)}</span>
         <strong>${averageRating.toFixed(1)}</strong>
         <small>(${dishReviews.length})</small>
         ${
           includesSampleRating
             ? '<small class="food-card-rating-source">Sample</small>'
             : ""
         }`
      : `<span class="food-card-rating-empty-stars" aria-hidden="true">${renderStars(0)}</span>`;

    return `
      <div class="col-12 col-sm-6 col-lg-3">
        <article class="card food-card">
          <div class="food-card-visual">
            <img src="${dish.image}" class="card-img-top" alt="${escapeHtml(dish.name)}" loading="lazy">
            <div class="food-card-rating" role="img" aria-label="${
              dishReviews.length
                ? `${includesSampleRating ? "Sample rating" : "Average rating"} ${averageRating.toFixed(1)} out of 5 from ${dishReviews.length} reviews`
                : "No ratings yet"
            }">${ratingBadge}</div>
          </div>
          <div class="card-body d-flex flex-column">
            <span class="dish-category">${escapeHtml(dish.category)}</span>
            <h3 class="card-title">${escapeHtml(dish.name)}</h3>
            <p class="card-text small text-muted">${escapeHtml(dish.desc)}</p>
            <div class="mt-auto d-flex justify-content-between align-items-center gap-2">
              <span class="price">${formatPrice(dish.price)}</span>
              <button class="btn btn-bb btn-sm add-cart" data-id="${dish.id}">Add to cart</button>
            </div>
          </div>
        </article>
      </div>`;
  }

  function renderMenu() {
    $("#menuList").html(menuItems.map(renderFoodCard).join(""));
  }

  function renderReviews() {
    const reviews = getDisplayedReviews();
    const pageCount = Math.ceil(reviews.length / reviewPageSize);

    if (reviews.length === 0) {
      $("#reviewList").html(`
        <div class="col-12">
          <p class="reviews-empty-state">No reviews yet. Be the first to share feedback.</p>
        </div>`);
      $("#reviewsPagination").prop("hidden", true);
      return;
    }

    currentReviewPage = Math.min(currentReviewPage, pageCount);
    const startIndex = (currentReviewPage - 1) * reviewPageSize;
    const visibleReviews = reviews.slice(startIndex, startIndex + reviewPageSize);

    $("#reviewList")
      .html(
        visibleReviews
          .map(function (review) {
            return `
              <div class="col-12 col-md-6 col-lg-4">
                <article class="review-card">
                  
                  <div class="review-card-rating">
                    <span class="review-stars" role="img" aria-label="${review.rating} out of 5 stars">${renderStars(review.rating)}</span>
                    <strong>${review.rating}/5</strong>
                  </div>
                  <h3>${escapeHtml(review.dishName)}</h3>
                  <p class="review-comment">${escapeHtml(review.comment)}</p>
                  
                </article>
              </div>`;
          })
          .join(""),
      );
    $("#reviewsPagination").prop("hidden", pageCount <= 1);
    $("#reviewsPageStatus").text(`Page ${currentReviewPage} of ${pageCount}`);
    $("#reviewsPrevious").prop("disabled", currentReviewPage === 1);
    $("#reviewsNext").prop("disabled", currentReviewPage === pageCount);
  }

  function renderCheckout() {
    let itemCount = 0;
    let subtotal = 0;
    const basketRows = [];

    cart.forEach(function (quantity, id) {
      const dish = menuById.get(id);
      if (!dish) {
        throw new Error(`Basket item is not in the menu: ${id}`);
      }

      itemCount += quantity;
      subtotal += dish.price * quantity;
      basketRows.push(`
        <article class="basket-row">
          <div class="basket-info">
            <img src="${dish.image}" alt="" loading="lazy">
            <div>
              <h4>${dish.name}</h4>
              <p>${formatPrice(dish.price)} each</p>
            </div>
          </div>
          <div class="basket-actions">
            <div class="quantity-control" aria-label="Quantity for ${dish.name}">
              <button type="button" class="quantity-change" data-id="${id}" data-change="-1" aria-label="Remove one ${dish.name}">−</button>
              <span>${quantity}</span>
              <button type="button" class="quantity-change" data-id="${id}" data-change="1" aria-label="Add one ${dish.name}">+</button>
            </div>
            <strong>${formatPrice(dish.price * quantity)}</strong>
          </div>
        </article>`);
    });

    $("#cartCount").text(itemCount);
    $("#checkoutCount").text(
      `${itemCount} ${itemCount === 1 ? "item" : "items"}`,
    );
    $("#checkoutItems").html(
      basketRows.length
        ? basketRows.join("")
        : '<div class="basket-empty"><p>Your basket is empty.</p><a class="btn btn-bb" href="#menu">Browse the menu</a></div>',
    );
    $("#subtotal").text(formatPrice(subtotal));
    $("#deliveryFee").text(formatPrice(itemCount ? deliveryCharge : 0));
    $("#orderTotal").text(
      formatPrice(subtotal + (itemCount ? deliveryCharge : 0)),
    );
    $("#confirmOrder").prop("disabled", itemCount === 0);
  }

  $.getJSON("menu.json")
    .done(function (data) {
      menuItems = data.menu;
      menuItems.forEach(function (dish) {
        menuById.set(dish.id, dish);
      });

      submittedReviews = loadSubmittedReviews();
      sampleReviews = createSampleReviews(menuItems);
      renderMenu();
      renderReviews();
      $("#feedbackDish").append(
        menuItems
          .map(function (dish) {
            return `<option value="${dish.id}">${escapeHtml(dish.name)}</option>`;
          })
          .join(""),
      );

      const contact = data.contact;
      $("#contactInfo").html(`
        <li>📞 ${contact.phone}</li><li>✉️ ${contact.email}</li>
        <li>📍 ${contact.address}</li><li>🕒 ${contact.hours}</li>`);

      renderCheckout();
    })
    .fail(function () {
      $("#menuList").html(
        '<p class="text-danger">menu.json load nahi hui. Live Server se open karein.</p>',
      );
      $("#checkoutItems").html(
        '<p class="text-danger">Order menu load nahi ho saka. Page refresh karke dobara try karein.</p>',
      );
    });

  $("#feedbackForm").on("submit", function (event) {
    event.preventDefault();
    const formData = new FormData(this);
    const dish = menuById.get(String(formData.get("feedbackDish")));
    const name = String(formData.get("feedbackName")).trim();
    const comment = String(formData.get("feedbackComment")).trim();
    const rating = Number(formData.get("feedbackRating"));
    if (
      !dish ||
      !name ||
      !comment ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      $("#feedbackStatus")
        .removeClass("text-success")
        .addClass("text-danger")
        .text("Please enter your name, choose a dish, and add feedback.");
      return;
    }

    submittedReviews.unshift({
      id: `feedback-${Date.now()}`,
      name,
      dishId: dish.id,
      dishName: dish.name,
      rating,
      comment,
    });
    const saved = saveSubmittedReviews();
    currentReviewPage = 1;
    renderMenu();
    renderReviews();
    this.reset();
    $("#feedbackStatus")
      .removeClass("text-success text-danger")
      .text(
        saved
          ? ""
          : "Feedback could not be saved for next time and is available for this visit only.",
      );
    bootstrap.Modal.getOrCreateInstance(
      $("#feedbackConfirmationModal")[0],
    ).show();
  });

  $("#reviewsPrevious").on("click", function () {
    currentReviewPage = Math.max(1, currentReviewPage - 1);
    renderReviews();
  });

  $("#reviewsNext").on("click", function () {
    const pageCount = Math.ceil(
      getDisplayedReviews().length / reviewPageSize,
    );
    currentReviewPage = Math.min(pageCount, currentReviewPage + 1);
    renderReviews();
  });

  $(document).on("click", ".add-cart", function () {
    const id = String($(this).data("id"));
    cart.set(id, (cart.get(id) || 0) + 1);
    renderCheckout();

    const dish = menuById.get(id);
    $("#toastMsg").text(`${dish.name} added to your basket.`);
    bootstrap.Toast.getOrCreateInstance($("#cartToast")[0], {
      delay: 1800,
    }).show();
  });

  $(document).on("click", ".quantity-change", function () {
    const id = String($(this).data("id"));
    const quantity = (cart.get(id) || 0) + Number($(this).data("change"));

    if (quantity > 0) {
      cart.set(id, quantity);
    } else {
      cart.delete(id);
    }

    renderCheckout();
  });

  $("#orderForm").on("submit", function (event) {
    event.preventDefault();

    if (cart.size === 0) {
      return;
    }

    const formData = new FormData(this);
    const orderNumber = `BB-${Date.now().toString().slice(-6)}`;
    const customerName = formData.get("customerName");
    const total = $("#orderTotal").text();

    $("#confirmationDetails").text(
      `Order ${orderNumber} for ${customerName} · Total ${total} · Cash on delivery`,
    );
    bootstrap.Modal.getOrCreateInstance($("#orderConfirmationModal")[0]).show();
  });

  $("#orderConfirmationModal").on("hidden.bs.modal", function () {
    cart.clear();
    $("#orderForm")[0].reset();
    renderCheckout();
  });

  const backToTop = document.getElementById("backToTop");
  function updateBackToTop() {
    const isVisible = window.scrollY > 420;
    backToTop.classList.toggle("is-visible", isVisible);
    backToTop.setAttribute("aria-hidden", String(!isVisible));
    backToTop.tabIndex = isVisible ? 0 : -1;
  }

  window.addEventListener("scroll", updateBackToTop, { passive: true });
  backToTop.addEventListener("click", function () {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? "auto"
      : "smooth";
    window.scrollTo({ top: 0, behavior });
  });
  updateBackToTop();
});
